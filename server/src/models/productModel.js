import { getDbPool, sql } from '../config/database.js';

function roundSalePrice(value) {
  const amount = Number(value || 0);
  if (!amount) return null;
  return Math.ceil(amount / 1000) * 1000;
}

function buildProductWhere({ search, category, brand, brand_id, brandId, gender, size, color, price, supplier_id, supplierId }) {
  const conditions = ['1 = 1'];
  const inputs = [];

  if (search) {
    conditions.push('(p.name LIKE @search OR p.sku LIKE @search)');
    inputs.push(['search', sql.NVarChar, `%${search}%`]);
  }
  if (category) {
    conditions.push('c.slug = @category');
    inputs.push(['category', sql.NVarChar, category]);
  }
  if (brand) {
    conditions.push('b.slug = @brand');
    inputs.push(['brand', sql.NVarChar, brand]);
  }
  const selectedBrandId = brand_id || brandId;
  if (selectedBrandId) {
    conditions.push('p.id_brand = @brandId');
    inputs.push(['brandId', sql.Int, Number(selectedBrandId)]);
  }
  const selectedSupplierId = supplier_id || supplierId;
  if (selectedSupplierId) {
    conditions.push('b.id_supplier = @supplierId');
    inputs.push(['supplierId', sql.Int, Number(selectedSupplierId)]);
  }
  if (gender) {
    conditions.push('p.gender = @gender');
    inputs.push(['gender', sql.NVarChar, gender]);
  }
  if (size) {
    conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pv WHERE pv.id_product = p.id AND pv.size = @size)');
    inputs.push(['size', sql.NVarChar, size]);
  }
  if (color) {
    conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pv WHERE pv.id_product = p.id AND pv.color = @color)');
    inputs.push(['color', sql.NVarChar, color]);
  }
  if (price === 'under_500') conditions.push('COALESCE(p.discount_price, p.price) < 500000');
  if (price === '500_1000') conditions.push('COALESCE(p.discount_price, p.price) BETWEEN 500000 AND 1000000');
  if (price === 'over_1000') conditions.push('COALESCE(p.discount_price, p.price) > 1000000');

  return { whereClause: `WHERE ${conditions.join(' AND ')}`, inputs };
}

async function syncImagesAndVariants(pool, productId, images = [], variants = []) {
  await pool.request().input('id', sql.Int, productId).query(`DELETE FROM dbo.product_images WHERE id_product = @id;`);

  for (let i = 0; i < images.length; i += 1) {
    const image = images[i];
    if (!image) continue;
    await pool.request()
      .input('id_product', sql.Int, productId)
      .input('image_url', sql.NVarChar, image)
      .input('is_primary', sql.Bit, i === 0 ? 1 : 0)
      .query('INSERT INTO dbo.product_images (id_product, image_url, is_primary) VALUES (@id_product, @image_url, @is_primary)');
  }

  const existingVariantsResult = await pool.request()
    .input('id_product', sql.Int, productId)
    .query('SELECT id, size, color FROM dbo.product_variants WHERE id_product = @id_product');

  const existingMap = new Map(
    (existingVariantsResult.recordset || []).map((row) => [`${String(row.size || '').toLowerCase()}__${String(row.color || '').toLowerCase()}`, row])
  );
  const seenKeys = new Set();

  for (const variant of variants) {
    if (!variant?.size || !variant?.color) continue;
    const key = `${String(variant.size).toLowerCase()}__${String(variant.color).toLowerCase()}`;
    const stock = Number(variant.stock || 0);
    const skuSuffix = variant.sku_suffix || null;
    seenKeys.add(key);

    const existing = existingMap.get(key);
    if (existing) {
      await pool.request()
        .input('id', sql.Int, existing.id)
        .input('stock', sql.Int, stock)
        .input('sku_suffix', sql.NVarChar, skuSuffix)
        .query('UPDATE dbo.product_variants SET stock = @stock, sku_suffix = @sku_suffix WHERE id = @id');
    } else {
      await pool.request()
        .input('id_product', sql.Int, productId)
        .input('size', sql.NVarChar, variant.size)
        .input('color', sql.NVarChar, variant.color)
        .input('stock', sql.Int, stock)
        .input('sku_suffix', sql.NVarChar, skuSuffix)
        .query('INSERT INTO dbo.product_variants (id_product, size, color, stock, sku_suffix) VALUES (@id_product, @size, @color, @stock, @sku_suffix)');
    }
  }

  for (const row of existingVariantsResult.recordset || []) {
    const key = `${String(row.size || '').toLowerCase()}__${String(row.color || '').toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    // giữ lại variant cũ để tránh lỗi FK từ cart_items / order_items
  }
}

function parseJsonArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^null$/i, '')
    .replace(/^undefined$/i, '');
}

function normalizeMaterial(value) {
  return normalizeText(value);
}

export async function getMaterials() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT DISTINCT LTRIM(RTRIM(material)) AS material
    FROM dbo.products
    WHERE material IS NOT NULL AND LTRIM(RTRIM(material)) <> ''
    ORDER BY LTRIM(RTRIM(material)) ASC
  `);
  return (result.recordset || []).map((row) => normalizeMaterial(row.material)).filter(Boolean);
}

export async function getProducts(params = {}) {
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
  if (sort === 'newest') orderBy = 'ORDER BY p.is_new DESC, p.created_at DESC';

  const countRequest = pool.request();
  inputs.forEach(([key, type, value]) => countRequest.input(key, type, value));
  const countResult = await countRequest.query(`
    SELECT COUNT(*) AS total
    FROM dbo.products p
    INNER JOIN dbo.categories c ON c.id = p.id_category
    INNER JOIN dbo.brands b ON b.id = p.id_brand
    LEFT JOIN dbo.suppliers s ON s.id = b.id_supplier
    ${whereClause}
  `);

  const dataQuery = await request.query(`
    SELECT p.id, p.sku, p.name, p.image, p.price, p.discount_price, p.description, p.material, p.gender, p.status, p.id_category, p.id_brand, p.is_best_seller, p.is_new,
           c.name AS category_name, c.slug AS category_slug,
           b.name AS brand_name, b.slug AS brand_slug, b.id_supplier, s.name AS supplier_name,
           ISNULL(pi.images_json, '[]') AS images,
           ISNULL(pv.variants_json, '[]') AS variants
    FROM dbo.products p
    INNER JOIN dbo.categories c ON c.id = p.id_category
    INNER JOIN dbo.brands b ON b.id = p.id_brand
    LEFT JOIN dbo.suppliers s ON s.id = b.id_supplier
    OUTER APPLY (
      SELECT id, image_url, is_primary
      FROM dbo.product_images
      WHERE id_product = p.id
      ORDER BY is_primary DESC, id ASC
      FOR JSON PATH
    ) pi(images_json)
    OUTER APPLY (
      SELECT id, size, color, stock, sku_suffix
      FROM dbo.product_variants
      WHERE id_product = p.id
      ORDER BY size ASC, color ASC
      FOR JSON PATH
    ) pv(variants_json)
    ${whereClause}
    ${orderBy}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  const items = dataQuery.recordset.map((item) => ({
    ...item,
    supplierId: item.id_supplier ?? null,
    supplierName: item.supplier_name ?? null,
    material: normalizeMaterial(item.material),
    images: parseJsonArray(item.images),
    variants: parseJsonArray(item.variants),
  }));

  return { items, total: countResult.recordset[0]?.total || 0 };
}

export async function getProductById(id) {
  const pool = await getDbPool();
  const productResult = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 p.id, p.sku, p.name, p.image, p.price, p.discount_price, p.description, p.material, p.gender, p.status,
      p.id_category, p.id_brand, p.is_best_seller, p.is_new, c.name AS category_name, c.slug AS category_slug,
      b.name AS brand_name, b.slug AS brand_slug
    FROM dbo.products p
    INNER JOIN dbo.categories c ON c.id = p.id_category
    INNER JOIN dbo.brands b ON b.id = p.id_brand
    WHERE p.id = @id
  `);
  const product = productResult.recordset[0];
  if (!product) return null;

  const [images, variants, related] = await Promise.all([
    pool.request().input('id', sql.Int, id).query(`SELECT id, image_url, is_primary FROM dbo.product_images WHERE id_product = @id ORDER BY is_primary DESC, id ASC`),
    pool.request().input('id', sql.Int, id).query(`SELECT id, size, color, stock, sku_suffix FROM dbo.product_variants WHERE id_product = @id ORDER BY size ASC, color ASC`),
    pool.request().input('productId', sql.Int, id).query(`SELECT TOP 4 p.id, p.name, p.image, p.price, p.discount_price, p.material, b.name AS brand_name, b.slug AS brand_slug FROM dbo.products p INNER JOIN dbo.brands b ON b.id = p.id_brand WHERE p.id_category = (SELECT id_category FROM dbo.products WHERE id = @productId) AND p.id <> @productId AND p.status = N'active' ORDER BY p.is_best_seller DESC, p.created_at DESC`)
  ]);

  return { ...product, images: images.recordset, variants: variants.recordset, related: related.recordset };
}

export async function getProductFullById(id) {
  const pool = await getDbPool();
  const result = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1
      p.id, p.sku, p.name, p.image, p.price, p.discount_price, p.description, p.material, p.gender, p.status,
      p.id_category, p.id_brand, p.is_best_seller, p.is_new,
      c.name AS category_name, c.slug AS category_slug,
      b.name AS brand_name, b.slug AS brand_slug, b.id_supplier,
      s.name AS supplier_name, s.supplier_code
    FROM dbo.products p
    INNER JOIN dbo.categories c ON c.id = p.id_category
    INNER JOIN dbo.brands b ON b.id = p.id_brand
    LEFT JOIN dbo.suppliers s ON s.id = b.id_supplier
    WHERE p.id = @id
  `);

  const product = result.recordset[0] || null;
  if (!product) return null;

  const variants = await pool.request().input('id', sql.Int, id).query(`
    SELECT id, size, color, stock, sku_suffix
    FROM dbo.product_variants
    WHERE id_product = @id
    ORDER BY size ASC, color ASC
  `);

  return {
    ...product,
    brandId: product.id_brand,
    brandName: product.brand_name,
    supplierId: product.id_supplier,
    supplierName: product.supplier_name,
    variants: variants.recordset,
  };
}

export async function getProductVariants(productId) {
  const pool = await getDbPool();
  const result = await pool.request().input('productId', sql.Int, productId).query(`
    SELECT
      pv.id,
      pv.id AS variant_id,
      pv.id_product AS product_id,
      pv.size,
      pv.color,
      pv.stock,
      pv.sku_suffix,
      CONCAT(p.sku, ISNULL(pv.sku_suffix, '')) AS sku,
      COALESCE(CASE WHEN p.discount_price IS NOT NULL THEN CEILING(p.discount_price / 1000.0) * 1000 ELSE NULL END, p.price) AS price
    FROM dbo.product_variants pv
    INNER JOIN dbo.products p ON p.id = pv.id_product
    WHERE pv.id_product = @productId
    ORDER BY pv.size ASC, pv.color ASC
  `);
  return result.recordset;
}

export async function getProductVariantBySelection(productId, size, color) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('productId', sql.Int, productId)
    .input('size', sql.NVarChar, size)
    .input('color', sql.NVarChar, color)
    .query(`
      SELECT TOP 1
        pv.id,
        pv.id AS variant_id,
        pv.id_product AS product_id,
        pv.size,
        pv.color,
        pv.stock,
        pv.sku_suffix,
        CONCAT(p.sku, ISNULL(pv.sku_suffix, '')) AS sku,
        COALESCE(CASE WHEN p.discount_price IS NOT NULL THEN CEILING(p.discount_price / 1000.0) * 1000 ELSE NULL END, p.price) AS price
      FROM dbo.product_variants pv
      INNER JOIN dbo.products p ON p.id = pv.id_product
      WHERE pv.id_product = @productId
        AND pv.size = @size
        AND pv.color = @color
    `);
  return result.recordset[0] || null;
}

export async function getProductReviews(productId) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('productId', sql.Int, productId)
    .query(`
      SELECT
        r.id,
        r.id_product,
        r.id_customer,
        r.rating,
        r.title,
        r.content,
        r.status,
        r.created_at,
        c.full_name AS customer_name,
        c.email AS customer_email
      FROM dbo.reviews r
      INNER JOIN dbo.customers c ON c.id = r.id_customer
      WHERE r.id_product = @productId
        AND r.status = N'published'
      ORDER BY r.created_at DESC, r.id DESC
    `);
  return result.recordset;
}

export async function upsertProductReview(productId, customerId, payload = {}) {
  const pool = await getDbPool();
  const rating = Math.max(1, Math.min(5, Number(payload.rating || 0)));
  const title = normalizeText(payload.title || '').slice(0, 200) || null;
  const content = normalizeText(payload.content || '');
  if (!rating) throw new Error('Vui lòng chọn số sao đánh giá');
  if (!content) throw new Error('Vui lòng nhập nội dung bình luận');

  const product = await pool.request()
    .input('productId', sql.Int, productId)
    .query('SELECT TOP 1 id FROM dbo.products WHERE id = @productId');
  if (!product.recordset[0]) return null;

  const result = await pool.request()
    .input('productId', sql.Int, productId)
    .input('customerId', sql.Int, customerId)
    .input('rating', sql.Int, rating)
    .input('title', sql.NVarChar, title)
    .input('content', sql.NVarChar, content)
    .query(`
      IF EXISTS (SELECT 1 FROM dbo.reviews WHERE id_customer = @customerId AND id_product = @productId)
      BEGIN
        UPDATE dbo.reviews
        SET rating = @rating,
            title = @title,
            content = @content,
            status = N'published',
            updated_at = SYSDATETIME()
        OUTPUT INSERTED.id
        WHERE id_customer = @customerId AND id_product = @productId;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.reviews (id_customer, id_product, rating, title, content, status)
        OUTPUT INSERTED.id
        VALUES (@customerId, @productId, @rating, @title, @content, N'published');
      END
    `);

  return result.recordset[0] || null;
}

export async function getVariantForCart(variantId) {
  const pool = await getDbPool();
  const result = await pool.request().input('variantId', sql.Int, variantId).query(`
    SELECT TOP 1
      pv.id AS variant_id,
      pv.id_product AS product_id,
      pv.size,
      pv.color,
      pv.stock,
      CONCAT(p.sku, ISNULL(pv.sku_suffix, '')) AS sku,
      p.name,
      p.image,
      p.status,
      COALESCE(CASE WHEN p.discount_price IS NOT NULL THEN CEILING(p.discount_price / 1000.0) * 1000 ELSE NULL END, p.price) AS price
    FROM dbo.product_variants pv
    INNER JOIN dbo.products p ON p.id = pv.id_product
    WHERE pv.id = @variantId
  `);
  return result.recordset[0] || null;
}

export async function createProduct(payload) {
  const pool = await getDbPool();
  const price = Number(payload.price || 0);
  const rawDiscount = payload.discount_price === '' || payload.discount_price === null || payload.discount_price === undefined
    ? null
    : Number(payload.discount_price);
  const roundedDiscount = roundSalePrice(rawDiscount);
  const discountPrice = roundedDiscount && roundedDiscount > 0 && roundedDiscount < price ? roundedDiscount : null;
  const result = await pool.request()
    .input('sku', sql.NVarChar, payload.sku)
    .input('name', sql.NVarChar, payload.name)
    .input('image', sql.NVarChar, payload.image || null)
    .input('price', sql.Decimal(18, 2), price)
    .input('discount_price', sql.Decimal(18, 2), discountPrice)
    .input('description', sql.NVarChar, payload.description || null)
    .input('material', sql.NVarChar, payload.material || null)
    .input('gender', sql.NVarChar, payload.gender)
    .input('status', sql.NVarChar, payload.status || 'active')
    .input('id_category', sql.Int, Number(payload.id_category))
    .input('id_brand', sql.Int, Number(payload.id_brand))
    .input('is_new', sql.Bit, payload.is_new ? 1 : 0)
    .input('is_best_seller', sql.Bit, payload.is_best_seller ? 1 : 0)
    .query(`
      INSERT INTO dbo.products (sku, name, image, price, discount_price, description, material, gender, status, id_category, id_brand, is_new, is_best_seller)
      OUTPUT INSERTED.id
      VALUES (@sku, @name, @image, @price, @discount_price, @description, @material, @gender, @status, @id_category, @id_brand, @is_new, @is_best_seller)
    `);

  const productId = result.recordset[0]?.id;
  if (!productId) return null;
  await syncImagesAndVariants(pool, productId, payload.images || [], payload.variants || []);
  return getProductById(productId);
}

export async function updateProduct(id, payload) {
  const pool = await getDbPool();
  const price = Number(payload.price || 0);
  const rawDiscount = payload.discount_price === '' || payload.discount_price === null || payload.discount_price === undefined
    ? null
    : Number(payload.discount_price);
  const roundedDiscount = roundSalePrice(rawDiscount);
  const discountPrice = roundedDiscount && roundedDiscount > 0 && roundedDiscount < price ? roundedDiscount : null;
  await pool.request()
    .input('id', sql.Int, id)
    .input('sku', sql.NVarChar, payload.sku)
    .input('name', sql.NVarChar, payload.name)
    .input('image', sql.NVarChar, payload.image || null)
    .input('price', sql.Decimal(18, 2), price)
    .input('discount_price', sql.Decimal(18, 2), discountPrice)
    .input('description', sql.NVarChar, payload.description || null)
    .input('material', sql.NVarChar, payload.material || null)
    .input('gender', sql.NVarChar, payload.gender)
    .input('status', sql.NVarChar, payload.status || 'active')
    .input('id_category', sql.Int, Number(payload.id_category))
    .input('id_brand', sql.Int, Number(payload.id_brand))
    .input('is_new', sql.Bit, payload.is_new ? 1 : 0)
    .input('is_best_seller', sql.Bit, payload.is_best_seller ? 1 : 0)
    .query(`
      UPDATE dbo.products
      SET sku = @sku,
          name = @name,
          image = @image,
          price = @price,
          discount_price = @discount_price,
          description = @description,
          material = @material,
          gender = @gender,
          status = @status,
          id_category = @id_category,
          id_brand = @id_brand,
          is_new = @is_new,
          is_best_seller = @is_best_seller
      WHERE id = @id
    `);

  await syncImagesAndVariants(pool, id, payload.images || [], payload.variants || []);
  return getProductById(id);
}

export async function deleteProduct(id) {
  const pool = await getDbPool();
  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.products WHERE id = @id');
  return true;
}
