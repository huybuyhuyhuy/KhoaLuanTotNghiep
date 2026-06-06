import { getDbPool, sql } from '../config/database.js';

function buildProductWhere({ search, category, brand, gender, size, color, price }) {
  const conditions = ['p.status = N\'active\''];
  const inputs = [];

  if (search) { conditions.push('(p.name LIKE @search OR p.sku LIKE @search)'); inputs.push(['search', sql.NVarChar, `%${search}%`]); }
  if (category) { conditions.push('c.slug = @category'); inputs.push(['category', sql.NVarChar, category]); }
  if (brand) { conditions.push('b.slug = @brand'); inputs.push(['brand', sql.NVarChar, brand]); }
  if (gender) { conditions.push('p.gender = @gender'); inputs.push(['gender', sql.NVarChar, gender]); }
  if (size) { conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pv WHERE pv.id_product = p.id AND pv.size = @size)'); inputs.push(['size', sql.NVarChar, size]); }
  if (color) { conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pv WHERE pv.id_product = p.id AND pv.color = @color)'); inputs.push(['color', sql.NVarChar, color]); }
  if (price === 'under_500') conditions.push('COALESCE(p.discount_price, p.price) < 500000');
  if (price === '500_1000') conditions.push('COALESCE(p.discount_price, p.price) BETWEEN 500000 AND 1000000');
  if (price === 'over_1000') conditions.push('COALESCE(p.discount_price, p.price) > 1000000');

  return { whereClause: `WHERE ${conditions.join(' AND ')}`, inputs };
}

export async function getProducts(params = {}) {
  try {
    const pool = await getDbPool();
    const { page = 1, limit = 12, sort = 'latest', ...filters } = params;
    const offset = (Number(page) - 1) * Number(limit);
    const { whereClause, inputs } = buildProductWhere(filters);

    const request = pool.request();
    inputs.forEach(([key, type, value]) => request.input(key, type, value));
    request.input('offset', sql.Int, offset).input('limit', sql.Int, Number(limit));

    let orderBy = 'ORDER BY p.created_at DESC';
    if (sort === 'price_asc') orderBy = 'ORDER BY COALESCE(p.discount_price, p.price) ASC';
    if (sort === 'price_desc') orderBy = 'ORDER BY COALESCE(p.discount_price, p.price) DESC';
    if (sort === 'best_seller') orderBy = 'ORDER BY p.is_best_seller DESC, p.created_at DESC';

    const countRequest = pool.request();
    inputs.forEach(([key, type, value]) => countRequest.input(key, type, value));
    const countResult = await countRequest.query(`
      SELECT COUNT(*) AS total
      FROM dbo.products p
      INNER JOIN dbo.categories c ON c.id = p.id_category
      INNER JOIN dbo.brands b ON b.id = p.id_brand
      ${whereClause}
    `);

    const dataQuery = await request.query(`
      SELECT p.id, p.sku, p.name, p.image, p.price, p.discount_price, p.gender, p.is_best_seller, p.is_new,
             c.name AS category_name, c.slug AS category_slug,
             b.name AS brand_name, b.slug AS brand_slug
      FROM dbo.products p
      INNER JOIN dbo.categories c ON c.id = p.id_category
      INNER JOIN dbo.brands b ON b.id = p.id_brand
      ${whereClause}
      ${orderBy}
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    return {
      items: dataQuery.recordset,
      total: countResult.recordset[0]?.total || 0
    };
  } catch (error) {
    console.error('[getProducts error]', error);
    throw error;
  }
}

export async function getProductById(id) {
  try {
    const pool = await getDbPool();
    const productResult = await pool.request().input('id', sql.Int, id).query(`
      SELECT TOP 1 p.id, p.sku, p.name, p.image, p.price, p.discount_price, p.description, p.material, p.gender, p.status,
        p.is_best_seller, p.is_new, c.name AS category_name, c.slug AS category_slug,
        b.name AS brand_name, b.slug AS brand_slug
      FROM dbo.products p
      INNER JOIN dbo.categories c ON c.id = p.id_category
      INNER JOIN dbo.brands b ON b.id = p.id_brand
      WHERE p.id = @id
    `);
    const product = productResult.recordset[0];
    if (!product) return null;

    const [images, variants, related] = await Promise.all([
      pool.request().input('id', sql.Int, id).query(`
        SELECT id, image_url, is_primary
        FROM dbo.product_images
        WHERE id_product = @id
        ORDER BY is_primary DESC, id ASC
      `),
      pool.request().input('id', sql.Int, id).query(`
        SELECT id, size, color, stock, sku_suffix
        FROM dbo.product_variants
        WHERE id_product = @id
        ORDER BY size ASC, color ASC
      `),
      pool.request().input('productId', sql.Int, id).query(`
        SELECT TOP 4 p.id, p.name, p.image, p.price, p.discount_price, b.name AS brand_name, b.slug AS brand_slug
        FROM dbo.products p
        INNER JOIN dbo.brands b ON b.id = p.id_brand
        WHERE p.id_category = (SELECT id_category FROM dbo.products WHERE id = @productId)
          AND p.id <> @productId
          AND p.status = N'active'
        ORDER BY p.is_best_seller DESC, p.created_at DESC
      `)
    ]);

    return { ...product, images: images.recordset, variants: variants.recordset, related: related.recordset };
  } catch (error) {
    console.error('[getProductById error]', error);
    throw error;
  }
}

export async function getRelatedProductsByProductId(productId) {
  const pool = await getDbPool();
  const result = await pool.request().input('productId', sql.Int, productId).query(`
    SELECT TOP 4 p.id, p.name, p.image, p.price, p.discount_price
    FROM dbo.products p
    WHERE p.id_category = (SELECT id_category FROM dbo.products WHERE id = @productId)
      AND p.id <> @productId
      AND p.status = N'active'
    ORDER BY p.is_best_seller DESC, p.created_at DESC
  `);
  return result.recordset;
}
