import { getDbPool, sql } from '../config/database.js';

export const ORDER_STATUS_DB = {
  Waiting: 'Waiting',
  Confirmed: 'Confirmed',
  Shipping: 'Shipping',
  Completed: 'Completed',
  Cancelled: 'Cancelled'
};

export const ORDER_STATUS_LABEL = {
  Waiting: 'Chờ duyệt',
  Confirmed: 'Đã xác nhận',
  Shipping: 'Đang giao',
  Completed: 'Hoàn tất',
  Cancelled: 'Đã huỷ'
};

export async function getOrdersByUserId(userId) {
  const pool = await getDbPool();
  const result = await pool.request().input('userId', sql.Int, userId).query(`
    SELECT id, order_code, total_amount, shipping_address, phone, payment_method, status, created_at
    FROM dbo.orders
    WHERE id_customer = @userId
    ORDER BY created_at DESC
  `);
  return result.recordset;
}

export async function getAllOrders() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT id, order_code, total_amount, shipping_address, phone, payment_method, status, created_at, id_customer
    FROM dbo.orders
    ORDER BY created_at DESC
  `);
  return result.recordset;
}

export async function getOrderById(orderId, userId = null) {
  const pool = await getDbPool();
  const request = pool.request().input('orderId', sql.Int, orderId);
  const whereClause = userId ? 'WHERE o.id = @orderId AND o.id_customer = @userId' : 'WHERE o.id = @orderId';
  if (userId) request.input('userId', sql.Int, userId);
  const orderResult = await request.query(`
    SELECT o.id, o.order_code, o.total_amount, o.shipping_address, o.phone, o.payment_method, o.status, o.created_at, o.id_customer
    FROM dbo.orders o
    ${whereClause}
  `);
  const order = orderResult.recordset[0] || null;
  if (!order) return null;
  const itemsResult = await pool.request().input('orderId', sql.Int, orderId).query(`
    SELECT oi.id, oi.id_product AS productId, oi.id_variant AS variantId, oi.quantity, oi.price, p.name AS product_name, p.image AS product_image
    FROM dbo.order_items oi
    LEFT JOIN dbo.products p ON p.id = oi.id_product
    WHERE oi.id_order = @orderId
  `);
  return { ...order, items: itemsResult.recordset };
}

export async function updateOrderStatusById(orderId, status) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('orderId', sql.Int, orderId)
    .input('status', sql.NVarChar, status)
    .query(`
      UPDATE dbo.orders
      SET status = @status
      OUTPUT INSERTED.id, INSERTED.order_code, INSERTED.status, INSERTED.created_at
      WHERE id = @orderId
    `);
  return result.recordset[0] || null;
}
