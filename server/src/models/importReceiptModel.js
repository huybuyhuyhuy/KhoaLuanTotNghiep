import { getDbPool, sql } from '../config/database.js';

async function ensureImportReceiptItemSnapshotColumns(pool) {
  await pool.request().query(`
    IF COL_LENGTH('dbo.import_receipt_items', 'brand_id') IS NULL
    BEGIN
      ALTER TABLE dbo.import_receipt_items ADD brand_id INT NULL;
    END;
    IF COL_LENGTH('dbo.import_receipt_items', 'supplier_id') IS NULL
    BEGIN
      ALTER TABLE dbo.import_receipt_items ADD supplier_id INT NULL;
    END;
  `);
}

async function reseedInventoryLogsIdentity(transaction) {
  await new sql.Request(transaction).query(`
    DECLARE @maxId INT = ISNULL((SELECT MAX(id) FROM dbo.inventory_logs), 0);
    DBCC CHECKIDENT ('dbo.inventory_logs', RESEED, @maxId) WITH NO_INFOMSGS;
  `);
}

export async function getImportReceipts(query = {}) {
  const { search = '' } = query;
  const pool = await getDbPool();
  const result = await pool.request()
    .input('search', sql.NVarChar, `%${search}%`)
    .query(`
      SELECT ir.id, ir.receipt_code, ir.supplier_id, s.name AS supplier_name, ir.total_amount, ir.note, ir.status,
             ir.created_by, u.full_name AS created_by_name, ir.created_at, ir.updated_at
      FROM dbo.import_receipts ir
      LEFT JOIN dbo.suppliers s ON s.id = ir.supplier_id
      LEFT JOIN dbo.users u ON u.id = ir.created_by
      WHERE (@search = '%%' OR ir.receipt_code LIKE @search OR s.name LIKE @search OR u.full_name LIKE @search)
      ORDER BY ir.created_at DESC, ir.id DESC
    `);
  return result.recordset;
}

export async function getImportReceiptById(id) {
  const pool = await getDbPool();
  await ensureImportReceiptItemSnapshotColumns(pool);
  const receiptResult = await pool.request().input('id', sql.Int, id).query(`
    SELECT ir.id, ir.receipt_code, ir.supplier_id, s.name AS supplier_name, s.contact_name, s.phone AS supplier_phone, s.email AS supplier_email,
           ir.total_amount, ir.note, ir.status, ir.created_by, u.full_name AS created_by_name, ir.created_at, ir.updated_at
    FROM dbo.import_receipts ir
    LEFT JOIN dbo.suppliers s ON s.id = ir.supplier_id
    LEFT JOIN dbo.users u ON u.id = ir.created_by
    WHERE ir.id = @id
  `);
  const receipt = receiptResult.recordset[0] || null;
  if (!receipt) return null;

  const itemsResult = await pool.request().input('id', sql.Int, id).query(`
    SELECT ii.id, ii.receipt_id, ii.product_id, ii.brand_id, ii.supplier_id, ii.variant_id, ii.quantity, ii.import_price, ii.subtotal, ii.created_at,
           p.name AS product_name, p.sku, b.name AS brand_name, s.name AS supplier_name, pv.size, pv.color
    FROM dbo.import_receipt_items ii
    LEFT JOIN dbo.products p ON p.id = ii.product_id
    LEFT JOIN dbo.brands b ON b.id = ii.brand_id
    LEFT JOIN dbo.suppliers s ON s.id = ii.supplier_id
    LEFT JOIN dbo.product_variants pv ON pv.id = ii.variant_id
    WHERE ii.receipt_id = @id
    ORDER BY ii.id ASC
  `);

  return { ...receipt, items: itemsResult.recordset };
}

export async function createImportReceipt(payload, createdBy) {
  const pool = await getDbPool();
  await ensureImportReceiptItemSnapshotColumns(pool);
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    await reseedInventoryLogsIdentity(transaction);

    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) throw new Error('Phiếu nhập phải có ít nhất một sản phẩm');

    const supplierId = Number(payload.supplier_id || payload.supplierId);
    const note = payload.note || null;
    const status = payload.status || 'Completed';
    const receiptCode = payload.receipt_code || `PN${Date.now()}`;

    const normalizedItems = [];
    for (const item of items) {
      const productId = Number(item.product_id || item.productId);
      const variantId = item.variant_id === '' || item.variant_id === null || item.variant_id === undefined ? null : Number(item.variant_id || item.variantId);
      const quantity = Number(item.quantity || 0);
      const importPrice = Number(item.import_price || item.importPrice || 0);
      if (!productId || quantity <= 0 || importPrice < 0) throw new Error('Dữ liệu sản phẩm nhập không hợp lệ');

      const relationResult = await new sql.Request(transaction)
        .input('productId', sql.Int, productId)
        .query(`
          SELECT TOP 1 p.id AS product_id, p.id_brand AS brand_id, b.id_supplier AS supplier_id
          FROM dbo.products p
          INNER JOIN dbo.brands b ON b.id = p.id_brand
          WHERE p.id = @productId
        `);
      const relationRow = relationResult.recordset[0] || null;
      if (!relationRow) throw new Error(`Không tìm thấy sản phẩm #${productId}`);
      if (!relationRow.supplier_id) throw new Error(`Sản phẩm #${productId} chưa gắn nhà cung cấp`);
      if (supplierId && Number(relationRow.supplier_id) !== supplierId) {
        throw new Error(`Sản phẩm #${productId} không thuộc nhà cung cấp đang chọn`);
      }

      const variantResult = await new sql.Request(transaction)
        .input('productId', sql.Int, productId)
        .input('variantId', sql.Int, variantId)
        .query(`
          SELECT TOP 1 id, id_product, size, color, stock
          FROM dbo.product_variants
          WHERE id_product = @productId AND (@variantId IS NULL OR id = @variantId)
          ORDER BY id ASC
        `);
      const variantRow = variantResult.recordset[0] || null;
      if (!variantRow) throw new Error(`Không tìm thấy biến thể phù hợp cho sản phẩm #${productId}`);

      normalizedItems.push({
        productId,
        brandId: Number(relationRow.brand_id),
        supplierId: Number(relationRow.supplier_id),
        variantId: variantRow.id,
        quantity,
        importPrice,
        subtotal: quantity * importPrice,
      });
    }

    const totalAmount = normalizedItems.reduce((sum, item) => sum + item.subtotal, 0);

    const receiptResult = await new sql.Request(transaction)
      .input('receiptCode', sql.NVarChar, receiptCode)
      .input('supplierId', sql.Int, supplierId)
      .input('totalAmount', sql.Decimal(18, 2), totalAmount)
      .input('note', sql.NVarChar, note)
      .input('status', sql.NVarChar, status)
      .input('createdBy', sql.Int, createdBy)
      .query(`
        INSERT INTO dbo.import_receipts (receipt_code, supplier_id, total_amount, note, status, created_by)
        OUTPUT INSERTED.id, INSERTED.receipt_code, INSERTED.status, INSERTED.created_at
        VALUES (@receiptCode, @supplierId, @totalAmount, @note, @status, @createdBy)
      `);

    const receipt = receiptResult.recordset[0];

    for (const item of normalizedItems) {
      await new sql.Request(transaction)
        .input('receiptId', sql.Int, receipt.id)
        .input('productId', sql.Int, item.productId)
        .input('brandId', sql.Int, item.brandId)
        .input('itemSupplierId', sql.Int, item.supplierId)
        .input('variantId', sql.Int, item.variantId)
        .input('quantity', sql.Int, item.quantity)
        .input('importPrice', sql.Decimal(18, 2), item.importPrice)
        .input('subtotal', sql.Decimal(18, 2), item.subtotal)
        .query(`
          INSERT INTO dbo.import_receipt_items (receipt_id, product_id, brand_id, supplier_id, variant_id, quantity, import_price, subtotal)
          VALUES (@receiptId, @productId, @brandId, @itemSupplierId, @variantId, @quantity, @importPrice, @subtotal)
        `);

      await new sql.Request(transaction)
        .input('variantId', sql.Int, item.variantId)
        .input('qty', sql.Int, item.quantity)
        .query(`
          UPDATE dbo.product_variants
          SET stock = stock + @qty
          WHERE id = @variantId
        `);

      await new sql.Request(transaction)
        .input('id_product', sql.Int, item.productId)
        .input('id_variant', sql.Int, item.variantId)
        .input('change_qty', sql.Int, item.quantity)
        .input('reason', sql.NVarChar, 'Nhập hàng')
        .input('reference_type', sql.NVarChar, 'import')
        .input('reference_id', sql.Int, receipt.id)
        .input('created_by', sql.Int, createdBy)
        .query(`
          INSERT INTO dbo.inventory_logs (id_product, id_variant, change_qty, reason, reference_type, reference_id, created_by)
          VALUES (@id_product, @id_variant, @change_qty, @reason, @reference_type, @reference_id, @created_by)
        `);
    }

    await transaction.commit();
    return receipt;
  } catch (error) {
    try { await transaction.rollback(); } catch {}
    throw error;
  }
}

export async function getImportReceiptStats() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT
      COUNT(*) AS totalReceipts,
      COALESCE(SUM(item_qty), 0) AS totalQuantity,
      COALESCE(SUM(total_amount), 0) AS totalValue
    FROM (
      SELECT ir.id, ir.total_amount, COALESCE(SUM(ii.quantity), 0) AS item_qty
      FROM dbo.import_receipts ir
      LEFT JOIN dbo.import_receipt_items ii ON ii.receipt_id = ir.id
      GROUP BY ir.id, ir.total_amount
    ) x
  `);
  const row = result.recordset[0] || { totalReceipts: 0, totalQuantity: 0, totalValue: 0 };
  return { totalReceipts: Number(row.totalReceipts || 0), totalQuantity: Number(row.totalQuantity || 0), totalValue: Number(row.totalValue || 0) };
}

export async function getImportHistory(query = {}) {
  const { search = '' } = query;
  const pool = await getDbPool();
  const result = await pool.request()
    .input('search', sql.NVarChar, `%${search}%`)
    .query(`
      SELECT TOP 200
        il.id,
        il.id_product,
        il.id_variant,
        il.change_qty,
        il.reason,
        il.reference_type,
        il.reference_id,
        il.created_by,
        il.created_at,
        p.name AS product_name,
        pv.size,
        pv.color,
        s.name AS supplier_name,
        u.full_name AS created_by_name
      FROM dbo.inventory_logs il
      LEFT JOIN dbo.products p ON p.id = il.id_product
      LEFT JOIN dbo.product_variants pv ON pv.id = il.id_variant
      LEFT JOIN dbo.import_receipts ir ON ir.id = il.reference_id AND il.reference_type = N'import'
      LEFT JOIN dbo.suppliers s ON s.id = ir.supplier_id
      LEFT JOIN dbo.users u ON u.id = il.created_by
      WHERE il.reference_type = N'import'
        AND (@search = '%%' OR p.name LIKE @search OR s.name LIKE @search OR u.full_name LIKE @search)
      ORDER BY il.created_at DESC, il.id DESC
    `);
  return result.recordset;
}
