import { getDbPool, sql } from '../config/database.js';

export async function getCartByUserId(userId) {
  const pool = await getDbPool();
  const cartResult = await pool.request().input('userId', sql.Int, userId).query(`
    SELECT TOP 1 id, id_customer, status, created_at
    FROM dbo.carts
    WHERE id_customer = @userId AND status = N'active'
    ORDER BY created_at DESC
  `);
  const cart = cartResult.recordset[0];
  if (!cart) return { cart: null, items: [], total: 0 };

  const itemsResult = await pool.request().input('cartId', sql.Int, cart.id).query(`
    SELECT ci.id, ci.quantity, ci.price, p.id AS product_id, p.name, p.image,
           pv.id AS variant_id, pv.size, pv.color, pv.stock
    FROM dbo.cart_items ci
    INNER JOIN dbo.products p ON p.id = ci.id_product
    LEFT JOIN dbo.product_variants pv ON pv.id = ci.id_variant
    WHERE ci.id_cart = @cartId
    ORDER BY ci.id DESC
  `);

  const items = itemsResult.recordset;
  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);

  return { cart, items, total };
}

export async function ensureCart(userId) {
  const pool = await getDbPool();
  const existing = await pool.request().input('userId', sql.Int, userId).query(`
    SELECT TOP 1 id
    FROM dbo.carts
    WHERE id_customer = @userId AND status = N'active'
    ORDER BY created_at DESC
  `);

  if (existing.recordset[0]) return existing.recordset[0].id;

  const created = await pool.request().input('userId', sql.Int, userId).query(`
    INSERT INTO dbo.carts (id_customer, status)
    OUTPUT INSERTED.id
    VALUES (@userId, N'active')
  `);

  return created.recordset[0].id;
}

export async function addCartItemByVariant(userId, { variant_id, variantId, quantity = 1 }) {
  const pool = await getDbPool();
  const cartId = await ensureCart(userId);
  const requestedQuantity = Math.max(1, Number(quantity || 1));

  const variantResult = await pool.request().input('variantId', sql.Int, Number(variant_id || variantId)).query(`
    SELECT TOP 1
      pv.id AS variant_id,
      pv.id_product AS product_id,
      pv.stock,
      COALESCE(CASE WHEN p.discount_price IS NOT NULL THEN CEILING(p.discount_price / 1000.0) * 1000 ELSE NULL END, p.price) AS price,
      p.status
    FROM dbo.product_variants pv
    INNER JOIN dbo.products p ON p.id = pv.id_product
    WHERE pv.id = @variantId
  `);
  const variant = variantResult.recordset[0] || null;
  if (!variant) throw new Error('Biến thể sản phẩm không tồn tại');
  if (variant.status !== 'active') throw new Error('Sản phẩm đang ngừng bán');
  if (Number(variant.stock || 0) <= 0) throw new Error('Biến thể sản phẩm đã hết hàng');

  const existingResult = await pool.request()
    .input('cartId', sql.Int, cartId)
    .input('variantId', sql.Int, variant.variant_id)
    .query(`
      SELECT TOP 1 id, quantity
      FROM dbo.cart_items
      WHERE id_cart = @cartId AND id_variant = @variantId
    `);
  const existing = existingResult.recordset[0] || null;
  const nextQuantity = Math.min(Number(existing?.quantity || 0) + requestedQuantity, Number(variant.stock || 0));

  if (existing) {
    await pool.request()
      .input('id', sql.Int, existing.id)
      .input('quantity', sql.Int, nextQuantity)
      .input('price', sql.Decimal(18, 2), Number(variant.price || 0))
      .query(`
        UPDATE dbo.cart_items
        SET quantity = @quantity,
            price = @price,
            updated_at = SYSDATETIME()
        WHERE id = @id
      `);
  } else {
    await pool.request()
      .input('cartId', sql.Int, cartId)
      .input('productId', sql.Int, variant.product_id)
      .input('variantId', sql.Int, variant.variant_id)
      .input('quantity', sql.Int, Math.min(requestedQuantity, Number(variant.stock || 0)))
      .input('price', sql.Decimal(18, 2), Number(variant.price || 0))
      .query(`
        INSERT INTO dbo.cart_items (id_cart, id_product, id_variant, quantity, price)
        VALUES (@cartId, @productId, @variantId, @quantity, @price)
      `);
  }

  return getCartByUserId(userId);
}
