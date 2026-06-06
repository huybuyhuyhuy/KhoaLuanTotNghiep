import { getDbPool, sql } from '../../config/database.js';
import { getCustomerRanks } from '../../models/customerModel.js';
import { addCouponUsageInTransaction, ensureCouponSchema } from '../../models/couponModel.js';

export const ORDER_STATUS_DB = {
  Pending: 'Pending',
  Confirmed: 'Confirmed',
  Shipping: 'Shipping',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
};

export const ORDER_STATUS_LABEL = {
  Pending: 'Chờ duyệt',
  Confirmed: 'Đã xác nhận',
  Shipping: 'Đang giao',
  Completed: 'Hoàn tất',
  Cancelled: 'Đã huỷ',
};

export const PAYMENT_STATUS_DB = {
  Unpaid: 'Unpaid',
  Paid: 'Paid',
};

export const PAYMENT_STATUS_LABEL = {
  Unpaid: 'Chưa thanh toán',
  Paid: 'Đã thanh toán',
};

async function reseedInventoryLogsIdentity(transaction) {
  await new sql.Request(transaction).query(`
    DECLARE @maxId INT = ISNULL((SELECT MAX(id) FROM dbo.inventory_logs), 0);
    DBCC CHECKIDENT ('dbo.inventory_logs', RESEED, @maxId) WITH NO_INFOMSGS;
  `);
}

export async function findProductVariantByProductAndSize(productId, size) {
  const pool = await getDbPool();
  const request = pool.request().input('productId', sql.Int, productId);
  if (size) request.input('size', sql.NVarChar, size);
  const result = await request.query(`
    SELECT TOP 1 id, id_product, size, color, stock, sku_suffix
    FROM dbo.product_variants
    WHERE id_product = @productId
      ${size ? 'AND size = @size' : ''}
    ORDER BY id ASC
  `);
  return result.recordset[0] || null;
}

export async function getCustomerRankSnapshot(customerId) {
  const pool = await getDbPool();
  const result = await pool.request().input('customerId', sql.Int, customerId).query(`
    SELECT TOP 1
      c.id AS customer_id,
      c.total_spent,
      c.rank_id,
      r.rank_name,
      r.discount_percent
    FROM dbo.customers c
    LEFT JOIN dbo.customer_ranks r ON r.id = c.rank_id
    WHERE c.id = @customerId
  `);
  const row = result.recordset[0] || null;
  if (!row) return { rankName: 'Bronze', discountPercent: 0, rankId: null, totalSpent: 0 };
  return {
    rankId: row.rank_id || null,
    rankName: row.rank_name || 'Bronze',
    discountPercent: Number(row.discount_percent || 0),
    totalSpent: Number(row.total_spent || 0),
  };
}

export async function createOrderWithDetails({
  userId,
  orderCode,
  subtotalAmount,
  rankName,
  rankDiscountPercent,
  rankDiscountAmount,
  totalAmount,
  shippingAddress,
  phone,
  note = null,
  paymentMethod,
  paymentStatus = PAYMENT_STATUS_DB.Unpaid,
  coupon = null,
  couponDiscountAmount = 0,
  items = [],
  createdBy = null,
}) {
  const pool = await getDbPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await reseedInventoryLogsIdentity(transaction);

    const normalizedItems = [];
    for (const item of items) {
      const variantId = Number(item.variantId || item.variant_id);
      const productId = Number(item.productId || item.id);
      const quantity = Number(item.quantity || 0);
      const size = item.size || null;
      if ((!variantId && !productId) || quantity <= 0) {
        throw new Error('Dữ liệu sản phẩm trong giỏ không hợp lệ');
      }
      const variantRequest = new sql.Request(transaction);
      if (variantId) variantRequest.input('variantId', sql.Int, variantId);
      if (productId) variantRequest.input('productId', sql.Int, productId);
      if (size) variantRequest.input('size', sql.NVarChar, size);
      const variant = await variantRequest.query(`
        SELECT TOP 1 id, id_product, size, color, stock, sku_suffix
        FROM dbo.product_variants
        WHERE ${variantId ? 'id = @variantId' : 'id_product = @productId'}
          ${!variantId && size ? 'AND size = @size' : ''}
        ORDER BY id ASC
      `);
      const variantRow = variant.recordset[0] || null;
      if (!variantRow) {
        throw new Error(`Sản phẩm #${productId} chưa có biến thể phù hợp`);
      }
      if (Number(variantRow.stock || 0) < quantity) {
        throw new Error(`Không đủ tồn kho cho sản phẩm ${item.productName || item.product_name || productId} size ${variantRow.size}`);
      }
      normalizedItems.push({
        productId: variantRow.id_product,
        variantId: variantRow.id,
        quantity,
        price: Number(item.price || 0),
        size: variantRow.size,
        stock: Number(variantRow.stock || 0),
      });
    }

    const orderResult = await new sql.Request(transaction)
      .input('userId', sql.Int, userId)
      .input('orderCode', sql.NVarChar, orderCode)
      .input('subtotalAmount', sql.Decimal(18, 2), subtotalAmount)
      .input('rankName', sql.NVarChar, rankName)
      .input('rankDiscountPercent', sql.Decimal(5, 2), rankDiscountPercent)
      .input('rankDiscountAmount', sql.Decimal(18, 2), rankDiscountAmount)
      .input('couponDiscountAmount', sql.Decimal(18, 2), Number(couponDiscountAmount || 0))
      .input('totalAmount', sql.Decimal(18, 2), totalAmount)
      .input('shippingAddress', sql.NVarChar, shippingAddress)
      .input('phone', sql.NVarChar, phone)
      .input('note', sql.NVarChar, note)
      .input('paymentMethod', sql.NVarChar, paymentMethod)
      .input('paymentStatus', sql.NVarChar, paymentStatus)
      .query(`
        INSERT INTO dbo.orders (id_customer, order_code, subtotal_amount, total_amount, rank_name, rank_discount_percent, rank_discount_amount, shipping_address, phone, note, payment_method, status, payment_status)
        OUTPUT INSERTED.id, INSERTED.order_code, INSERTED.status, INSERTED.payment_status
        VALUES (@userId, @orderCode, @subtotalAmount, @totalAmount, @rankName, @rankDiscountPercent, @rankDiscountAmount, @shippingAddress, @phone, @note, @paymentMethod, N'Pending', @paymentStatus)
      `);

    const order = orderResult.recordset[0];
    if (coupon?.id) {
      await addCouponUsageInTransaction(transaction, {
        couponId: Number(coupon.id),
        userId,
        orderId: order.id,
        discountAmount: Number(couponDiscountAmount || 0),
      });
    }

    for (const item of normalizedItems) {
      await new sql.Request(transaction)
        .input('orderId', sql.Int, order.id)
        .input('productId', sql.Int, item.productId)
        .input('variantId', sql.Int, item.variantId)
        .input('quantity', sql.Int, item.quantity)
        .input('price', sql.Decimal(18, 2), item.price)
        .query(`
          INSERT INTO dbo.order_items (id_order, id_product, id_variant, quantity, price)
          VALUES (@orderId, @productId, @variantId, @quantity, @price)
        `);

      await new sql.Request(transaction)
        .input('variantId', sql.Int, item.variantId)
        .input('qty', sql.Int, item.quantity)
        .input('orderId', sql.Int, order.id)
        .query(`
          UPDATE dbo.product_variants
          SET stock = stock - @qty
          WHERE id = @variantId
        `);

      await new sql.Request(transaction)
        .input('id_product', sql.Int, item.productId)
        .input('id_variant', sql.Int, item.variantId)
        .input('change_qty', sql.Int, -item.quantity)
        .input('reason', sql.NVarChar, 'order_created')
        .input('reference_type', sql.NVarChar, 'order')
        .input('reference_id', sql.Int, order.id)
        .input('created_by', sql.Int, createdBy)
        .query(`
          INSERT INTO dbo.inventory_logs (id_product, id_variant, change_qty, reason, reference_type, reference_id, created_by)
          VALUES (@id_product, @id_variant, @change_qty, @reason, @reference_type, @reference_id, @created_by)
        `);
    }

    await transaction.commit();
    return order;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getOrdersByUserId(userId) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request().input('userId', sql.Int, userId).query(`
    SELECT o.id, o.order_code, o.total_amount, o.shipping_address, o.phone, o.note, o.payment_method, o.status, o.payment_status, o.created_at, o.id_customer,
           c.full_name AS customer_name, c.email AS customer_email,
           COUNT(oi.id) AS item_count,
           cu.coupon_code,
           cu.coupon_name,
           ISNULL(cu.coupon_discount_amount, 0) AS coupon_discount_amount
    FROM dbo.orders o
    LEFT JOIN dbo.customers c ON c.id = o.id_customer
    LEFT JOIN dbo.order_items oi ON oi.id_order = o.id
    LEFT JOIN (
      SELECT u.order_id,
             MAX(c.coupon_code) AS coupon_code,
             MAX(c.name) AS coupon_name,
             CASE
               WHEN SUM(ISNULL(u.discount_amount, 0)) > 0 THEN SUM(ISNULL(u.discount_amount, 0))
               ELSE
                 CASE
                   WHEN (ISNULL(MAX(o2.subtotal_amount), 0) - ISNULL(MAX(o2.rank_discount_amount), 0) + CASE WHEN ISNULL(MAX(o2.subtotal_amount), 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(MAX(o2.total_amount), 0)) > 0
                   THEN ROUND(ISNULL(MAX(o2.subtotal_amount), 0) - ISNULL(MAX(o2.rank_discount_amount), 0) + CASE WHEN ISNULL(MAX(o2.subtotal_amount), 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(MAX(o2.total_amount), 0), 0)
                   ELSE 0
                 END
             END AS coupon_discount_amount
      FROM dbo.coupon_usages u
      INNER JOIN dbo.coupons c ON c.id = u.coupon_id
      INNER JOIN dbo.orders o2 ON o2.id = u.order_id
      WHERE u.status = 'used'
      GROUP BY u.order_id
    ) cu ON cu.order_id = o.id
    WHERE o.id_customer = @userId
    GROUP BY o.id, o.order_code, o.total_amount, o.shipping_address, o.phone, o.note, o.payment_method, o.status, o.payment_status, o.created_at, o.id_customer,
             c.full_name, c.email, cu.coupon_code, cu.coupon_name, cu.coupon_discount_amount
    ORDER BY o.created_at DESC
  `);
  return result.recordset;
}

export async function getAllOrders() {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request().query(`
    SELECT o.id, o.order_code, o.total_amount, o.shipping_address, o.phone, o.payment_method, o.status, o.payment_status, o.created_at, o.id_customer,
           c.full_name AS customer_name, c.email AS customer_email,
           COUNT(oi.id) AS item_count,
           cu.coupon_code,
           cu.coupon_name,
           ISNULL(cu.coupon_discount_amount, 0) AS coupon_discount_amount
    FROM dbo.orders o
    LEFT JOIN dbo.customers c ON c.id = o.id_customer
    LEFT JOIN dbo.order_items oi ON oi.id_order = o.id
    LEFT JOIN (
      SELECT u.order_id,
             MAX(c.coupon_code) AS coupon_code,
             MAX(c.name) AS coupon_name,
             CASE
               WHEN SUM(ISNULL(u.discount_amount, 0)) > 0 THEN SUM(ISNULL(u.discount_amount, 0))
               ELSE
                 CASE
                   WHEN (ISNULL(MAX(o2.subtotal_amount), 0) - ISNULL(MAX(o2.rank_discount_amount), 0) + CASE WHEN ISNULL(MAX(o2.subtotal_amount), 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(MAX(o2.total_amount), 0)) > 0
                   THEN ROUND(ISNULL(MAX(o2.subtotal_amount), 0) - ISNULL(MAX(o2.rank_discount_amount), 0) + CASE WHEN ISNULL(MAX(o2.subtotal_amount), 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(MAX(o2.total_amount), 0), 0)
                   ELSE 0
                 END
             END AS coupon_discount_amount
      FROM dbo.coupon_usages u
      INNER JOIN dbo.coupons c ON c.id = u.coupon_id
      INNER JOIN dbo.orders o2 ON o2.id = u.order_id
      WHERE u.status = 'used'
      GROUP BY u.order_id
    ) cu ON cu.order_id = o.id
    GROUP BY o.id, o.order_code, o.total_amount, o.shipping_address, o.phone, o.payment_method, o.status, o.payment_status, o.created_at, o.id_customer,
             c.full_name, c.email, cu.coupon_code, cu.coupon_name, cu.coupon_discount_amount
    ORDER BY o.created_at DESC
  `);
  return result.recordset;
}

export async function getOrderById(orderId, userId = null) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const request = pool.request().input('orderId', sql.Int, orderId);
  if (userId) request.input('userId', sql.Int, userId);
  const whereClause = userId ? 'AND o.id_customer = @userId' : '';
  const orderResult = await request.query(`
    SELECT o.id, o.order_code, o.subtotal_amount, o.total_amount, o.rank_name, o.rank_discount_percent, o.rank_discount_amount,
           o.shipping_address, o.phone, o.note, o.payment_method, o.status, o.payment_status, o.created_at, o.id_customer,
           c.full_name AS customer_name, c.email AS customer_email,
           cu.coupon_code,
           cu.coupon_name,
           CASE
             WHEN cu.coupon_code IS NULL THEN 0
             WHEN ISNULL(cu.discount_amount, 0) > 0 THEN ISNULL(cu.discount_amount, 0)
             ELSE
               CASE
                 WHEN (ISNULL(o.subtotal_amount, 0) - ISNULL(o.rank_discount_amount, 0) + CASE WHEN ISNULL(o.subtotal_amount, 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(o.total_amount, 0)) > 0
                 THEN ROUND(ISNULL(o.subtotal_amount, 0) - ISNULL(o.rank_discount_amount, 0) + CASE WHEN ISNULL(o.subtotal_amount, 0) >= 500000 THEN 0 ELSE 30000 END - ISNULL(o.total_amount, 0), 0)
                 ELSE 0
               END
           END AS coupon_discount_amount
    FROM dbo.orders o
    LEFT JOIN dbo.customers c ON c.id = o.id_customer
    LEFT JOIN (
      SELECT u.order_id,
             MAX(c.coupon_code) AS coupon_code,
             MAX(c.name) AS coupon_name,
             SUM(ISNULL(u.discount_amount, 0)) AS discount_amount
      FROM dbo.coupon_usages u
      INNER JOIN dbo.coupons c ON c.id = u.coupon_id
      WHERE u.status = 'used'
      GROUP BY u.order_id
    ) cu ON cu.order_id = o.id
    WHERE o.id = @orderId ${whereClause}
  `);
  const order = orderResult.recordset[0] || null;
  if (!order) return null;
  const itemsResult = await pool.request().input('orderId', sql.Int, orderId).query(`
    SELECT oi.id, oi.id_product AS productId, oi.id_variant AS variantId, oi.quantity, oi.price,
           p.name AS product_name, p.image AS product_image,
           pv.size, pv.color
    FROM dbo.order_items oi
    LEFT JOIN dbo.products p ON p.id = oi.id_product
    LEFT JOIN dbo.product_variants pv ON pv.id = oi.id_variant
    WHERE oi.id_order = @orderId
  `);
  return { ...order, items: itemsResult.recordset };
}

export async function updateOrderStatusById(orderId, status, paymentStatus = null) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('orderId', sql.Int, orderId)
    .input('status', sql.NVarChar, status)
    .input('paymentStatus', sql.NVarChar, paymentStatus)
    .query(`
      UPDATE dbo.orders
      SET status = @status,
          payment_status = COALESCE(@paymentStatus, payment_status),
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.order_code, INSERTED.status, INSERTED.payment_status, INSERTED.created_at, INSERTED.id_customer
      WHERE id = @orderId
    `);
  return result.recordset[0] || null;
}

export async function restoreOrderStock(orderId, createdBy = null) {
  const pool = await getDbPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await reseedInventoryLogsIdentity(transaction);

    const items = await new sql.Request(transaction)
      .input('orderId', sql.Int, orderId)
      .query(`
        SELECT id_product, id_variant, quantity
        FROM dbo.order_items
        WHERE id_order = @orderId
      `);

    for (const item of items.recordset) {
      await new sql.Request(transaction)
        .input('variantId', sql.Int, item.id_variant)
        .input('qty', sql.Int, item.quantity)
        .query(`
          UPDATE dbo.product_variants
          SET stock = stock + @qty
          WHERE id = @variantId
        `);

      await new sql.Request(transaction)
        .input('id_product', sql.Int, item.id_product)
        .input('id_variant', sql.Int, item.id_variant)
        .input('change_qty', sql.Int, item.quantity)
        .input('reason', sql.NVarChar, 'order_cancelled')
        .input('reference_type', sql.NVarChar, 'order')
        .input('reference_id', sql.Int, orderId)
        .input('created_by', sql.Int, createdBy)
        .query(`
          INSERT INTO dbo.inventory_logs (id_product, id_variant, change_qty, reason, reference_type, reference_id, created_by)
          VALUES (@id_product, @id_variant, @change_qty, @reason, @reference_type, @reference_id, @created_by)
        `);
    }

    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getOrderDashboardStats() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT
      COUNT(*) AS totalOrders,
      SUM(CASE WHEN status = N'Pending' THEN 1 ELSE 0 END) AS pendingOrders,
      SUM(CASE WHEN status = N'Confirmed' THEN 1 ELSE 0 END) AS confirmedOrders,
      SUM(CASE WHEN status = N'Shipping' THEN 1 ELSE 0 END) AS shippingOrders,
      SUM(CASE WHEN status = N'Completed' THEN 1 ELSE 0 END) AS completedOrders,
      SUM(CASE WHEN status = N'Cancelled' THEN 1 ELSE 0 END) AS cancelledOrders,
      SUM(CASE WHEN status = N'Completed' THEN total_amount ELSE 0 END) AS totalRevenue
    FROM dbo.orders
  `);
  return result.recordset[0] || {
    totalOrders: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    shippingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
  };
}
