import { getDbPool, sql } from '../config/database.js';

export async function getCartByUserId(userId) {
  const pool = await getDbPool();
  const result = await pool.request().input('userId', sql.Int, userId).query(`
    SELECT c.id AS cart_id, ci.id AS item_id, ci.quantity, CEILING(ci.price / 1000.0) * 1000 AS price,
      p.id AS product_id, p.name, p.image, p.price AS product_price, p.discount_price,
      pv.id AS variant_id, pv.size, pv.color, pv.stock
    FROM dbo.carts c
    LEFT JOIN dbo.cart_items ci ON ci.id_cart = c.id
    LEFT JOIN dbo.products p ON p.id = ci.id_product
    LEFT JOIN dbo.product_variants pv ON pv.id = ci.id_variant
    WHERE c.id_user = @userId AND c.status = N'active'
    ORDER BY ci.created_at DESC
  `);
  const rows = result.recordset;
  const items = rows.filter(r => r.item_id).map(r => ({
    id: r.item_id,
    quantity: r.quantity,
    price: r.price,
    product: { id: r.product_id, name: r.name, image: r.image, price: r.product_price, discount_price: r.discount_price },
    variant: r.variant_id ? { id: r.variant_id, size: r.size, color: r.color, stock: r.stock } : null
  }));
  return { items };
}

export async function ensureCart(userId) {
  const pool = await getDbPool();
  const existing = await pool.request().input('userId', sql.Int, userId).query(`SELECT TOP 1 id FROM dbo.carts WHERE id_user = @userId AND status = N'active' ORDER BY id DESC`);
  if (existing.recordset[0]) return existing.recordset[0].id;
  const created = await pool.request().input('userId', sql.Int, userId).query(`INSERT INTO dbo.carts (id_user, status) OUTPUT INSERTED.id VALUES (@userId, N'active')`);
  return created.recordset[0].id;
}
