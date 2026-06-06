import { getDbPool, sql } from '../config/database.js';

function normalizeStatus(value) {
  return String(value || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active';
}

function mapSupplier(row) {
  if (!row) return null;
  return {
    id: row.id ?? row.SupplierId,
    code: row.supplier_code ?? row.SupplierCode ?? row.code,
    name: row.name ?? row.SupplierName,
    representativeName: row.contact_name ?? row.RepresentativeName ?? row.representativeName,
    phone: row.phone ?? row.Phone,
    email: row.email ?? row.Email,
    address: row.address ?? row.Address,
    note: row.note ?? row.Note,
    status: row.status ?? row.Status,
    createdAt: row.created_at ?? row.CreatedAt,
    updatedAt: row.updated_at ?? row.UpdatedAt,
    totalReceipts: Number(row.TotalReceipts ?? row.totalReceipts ?? 0),
    totalImportValue: Number(row.TotalImportValue ?? row.totalImportValue ?? 0),
    lastImportDate: row.LastImportDate ?? row.lastImportDate ?? null,
  };
}

async function nextSupplierCode(pool) {
  const result = await pool.request().query(`
    SELECT TOP 1 supplier_code
    FROM dbo.suppliers
    ORDER BY id DESC
  `);
  const lastCode = result.recordset[0]?.supplier_code || 'SUP-0000';
  const match = String(lastCode).match(/(\d+)$/);
  const nextNumber = match ? Number(match[1]) + 1 : 1;
  return `SUP-${String(nextNumber).padStart(4, '0')}`;
}

export async function getSuppliers({ search = '', sortBy = 'createdAt', sortDir = 'desc', page = 1, pageSize = 10 } = {}) {
  const pool = await getDbPool();
  const offset = (Number(page) - 1) * Number(pageSize);
  const orderBy = { name: 'name', createdAt: 'created_at' }[sortBy] || 'created_at';
  const direction = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const countResult = await pool.request().input('search', sql.NVarChar, `%${search}%`).query(`
    SELECT COUNT(*) AS total
    FROM dbo.suppliers
    WHERE (@search = '%%' OR name LIKE @search OR phone LIKE @search)
  `);

  const data = await pool.request()
    .input('search', sql.NVarChar, `%${search}%`)
    .input('offset', sql.Int, offset)
    .input('pageSize', sql.Int, Number(pageSize))
    .query(`
      SELECT id, supplier_code, name, contact_name, phone, email, address, note, status, created_at, updated_at
      FROM dbo.suppliers
      WHERE (@search = '%%' OR name LIKE @search OR phone LIKE @search)
      ORDER BY ${orderBy} ${direction}
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `);

  return { items: data.recordset.map(mapSupplier), total: countResult.recordset[0]?.total || 0 };
}

export async function getSupplierById(id) {
  const pool = await getDbPool();
  const supplierResult = await pool.request().input('id', sql.Int, id).query(`
    SELECT id, supplier_code, name, contact_name, phone, email, address, note, status, created_at, updated_at
    FROM dbo.suppliers
    WHERE id = @id
  `);
  const supplier = supplierResult.recordset[0];
  if (!supplier) return null;
  return mapSupplier(supplier);
}

export async function createSupplier(payload) {
  const pool = await getDbPool();
  const code = payload.code || await nextSupplierCode(pool);

  const exists = await pool.request()
    .input('email', sql.NVarChar, payload.email)
    .input('phone', sql.NVarChar, payload.phone)
    .query(`SELECT TOP 1 id FROM dbo.suppliers WHERE (email = @email OR phone = @phone)`);
  if (exists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');

  const result = await pool.request()
    .input('code', sql.NVarChar, code)
    .input('name', sql.NVarChar, payload.name)
    .input('rep', sql.NVarChar, payload.representativeName || null)
    .input('phone', sql.NVarChar, payload.phone)
    .input('email', sql.NVarChar, payload.email)
    .input('address', sql.NVarChar, payload.address || null)
    .input('note', sql.NVarChar, payload.note || null)
    .input('status', sql.NVarChar, normalizeStatus(payload.status))
    .query(`
      INSERT INTO dbo.suppliers (supplier_code, name, contact_name, phone, email, address, note, status)
      OUTPUT INSERTED.id, INSERTED.supplier_code, INSERTED.name, INSERTED.contact_name, INSERTED.phone, INSERTED.email, INSERTED.address, INSERTED.note, INSERTED.status, INSERTED.created_at, INSERTED.updated_at
      VALUES (@code, @name, @rep, @phone, @email, @address, @note, @status)
    `);

  return mapSupplier(result.recordset[0]);
}

export async function updateSupplier(id, payload) {
  const pool = await getDbPool();
  const exists = await pool.request()
    .input('id', sql.Int, id)
    .input('email', sql.NVarChar, payload.email)
    .input('phone', sql.NVarChar, payload.phone)
    .query(`
      SELECT TOP 1 id
      FROM dbo.suppliers
      WHERE id <> @id AND (email = @email OR phone = @phone)
    `);
  if (exists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');

  const oldDataResult = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 * FROM dbo.suppliers WHERE id = @id
  `);
  const oldData = oldDataResult.recordset[0] || null;
  if (!oldData) return null;

  await pool.request()
    .input('id', sql.Int, id)
    .input('name', sql.NVarChar, payload.name)
    .input('rep', sql.NVarChar, payload.representativeName || null)
    .input('phone', sql.NVarChar, payload.phone)
    .input('email', sql.NVarChar, payload.email)
    .input('address', sql.NVarChar, payload.address || null)
    .input('note', sql.NVarChar, payload.note || null)
    .input('status', sql.NVarChar, normalizeStatus(payload.status))
    .query(`
      UPDATE dbo.suppliers
      SET name = @name,
          contact_name = @rep,
          phone = @phone,
          email = @email,
          address = @address,
          note = @note,
          status = @status,
          updated_at = SYSDATETIME()
      WHERE id = @id
    `);

  return getSupplierById(id);
}

export async function deleteSupplier(id) {
  const pool = await getDbPool();
  const receiptResult = await pool.request()
    .input('id', sql.Int, id)
    .query('SELECT COUNT(*) AS total FROM dbo.import_receipts WHERE supplier_id = @id');

  if (Number(receiptResult.recordset[0]?.total || 0) > 0) {
    throw new Error('Không thể xoá nhà cung cấp đã có phiếu nhập. Hãy chuyển trạng thái sang Ngừng hợp tác.');
  }

  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.suppliers WHERE id = @id');
  return true;
}

export async function getSupplierStatistics() {
  const pool = await getDbPool();
  const summary = await pool.request().query(`
    SELECT
      COUNT(*) AS totalSuppliers,
      SUM(CASE WHEN status = N'active' THEN 1 ELSE 0 END) AS activeSuppliers,
      SUM(CASE WHEN status = N'inactive' THEN 1 ELSE 0 END) AS inactiveSuppliers
    FROM dbo.suppliers
  `);

  return {
    ...summary.recordset[0],
    topSuppliers: [],
    monthlyValues: [],
  };
}
