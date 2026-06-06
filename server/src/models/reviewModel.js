import { getDbPool, sql } from '../config/database.js';

function normalizeText(value) {
  return String(value || '').trim();
}

function maskCustomerName(name) {
  const parts = normalizeText(name).split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Khách hàng';
  const last = parts[parts.length - 1] || '';
  return [...parts.slice(0, -1), `${last.slice(0, 1)}***`].join(' ');
}

async function ensureReviewSchema(pool) {
  await pool.request().query("IF COL_LENGTH('dbo.reviews', 'order_id') IS NULL ALTER TABLE dbo.reviews ADD order_id INT NULL;");
  await pool.request().query("IF COL_LENGTH('dbo.reviews', 'admin_reply') IS NULL ALTER TABLE dbo.reviews ADD admin_reply NVARCHAR(MAX) NULL;");
  await pool.request().query("IF COL_LENGTH('dbo.reviews', 'review_status') IS NULL ALTER TABLE dbo.reviews ADD review_status NVARCHAR(20) NULL;");
  await pool.request().query("UPDATE dbo.reviews SET review_status = CASE WHEN status = N'hidden' THEN N'hidden' ELSE N'visible' END WHERE review_status IS NULL;");
  await pool.request().query(`
    IF OBJECT_ID('dbo.review_images', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.review_images (
        image_id INT IDENTITY(1,1) PRIMARY KEY,
        review_id INT NOT NULL,
        image_url NVARCHAR(1000) NOT NULL,
        created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT FK_review_images_reviews FOREIGN KEY (review_id) REFERENCES dbo.reviews(id) ON DELETE CASCADE
      );
    END
  `);
}

async function attachImages(pool, reviews) {
  const ids = reviews.map((item) => Number(item.id)).filter(Boolean);
  if (!ids.length) return reviews;
  const result = await pool.request().query(`
    SELECT image_id, review_id, image_url
    FROM dbo.review_images
    WHERE review_id IN (${ids.join(',')})
    ORDER BY image_id ASC
  `);
  const map = new Map();
  for (const image of result.recordset || []) {
    const key = Number(image.review_id);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(image);
  }
  return reviews.map((review) => ({ ...review, images: map.get(Number(review.id)) || [] }));
}

function summarize(rows) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows) {
    const rating = Number(row.rating || 0);
    if (counts[rating] !== undefined) counts[rating] += 1;
  }
  const total = rows.length;
  const averageRating = total ? rows.reduce((sum, item) => sum + Number(item.rating || 0), 0) / total : 0;
  return { total, averageRating: Number(averageRating.toFixed(1)), counts };
}

export async function getProductReviews(productId, filters = {}) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const rating = Number(filters.rating || 0);
  const request = pool.request().input('productId', sql.Int, productId);
  if (rating) request.input('rating', sql.Int, rating);
  const result = await request.query(`
    SELECT r.id, r.id_product, r.id_customer, r.order_id, r.rating, r.title, r.content,
           COALESCE(r.review_status, CASE WHEN r.status = N'hidden' THEN N'hidden' ELSE N'visible' END) AS review_status,
           r.admin_reply, r.created_at, r.updated_at,
           c.full_name AS customer_name,
           p.name AS product_name
    FROM dbo.reviews r
    INNER JOIN dbo.customers c ON c.id = r.id_customer
    INNER JOIN dbo.products p ON p.id = r.id_product
    WHERE r.id_product = @productId
      AND COALESCE(r.review_status, CASE WHEN r.status = N'hidden' THEN N'hidden' ELSE N'visible' END) = N'visible'
      ${rating ? 'AND r.rating = @rating' : ''}
    ORDER BY r.created_at DESC, r.id DESC
  `);
  const rows = (result.recordset || []).map((item) => ({ ...item, customer_name: maskCustomerName(item.customer_name) }));
  return attachImages(pool, rows);
}

export async function getProductReviewStats(productId) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const result = await pool.request().input('productId', sql.Int, productId).query(`
    SELECT rating
    FROM dbo.reviews
    WHERE id_product = @productId
      AND COALESCE(review_status, CASE WHEN status = N'hidden' THEN N'hidden' ELSE N'visible' END) = N'visible'
  `);
  return summarize(result.recordset || []);
}

export async function getProductReviewEligibility(productId, customerId) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);

  const product = await pool.request()
    .input('productId', sql.Int, productId)
    .query('SELECT TOP 1 id FROM dbo.products WHERE id = @productId');

  if (!product.recordset[0]) {
    return {
      canReview: false,
      canEdit: false,
      message: 'Không tìm thấy sản phẩm',
    };
  }

  const availableOrder = await pool.request()
    .input('productId', sql.Int, productId)
    .input('customerId', sql.Int, customerId)
    .query(`
      SELECT TOP 1 o.id
      FROM dbo.orders o
      INNER JOIN dbo.order_items oi ON oi.id_order = o.id
      WHERE o.id_customer = @customerId
        AND oi.id_product = @productId
        AND o.status IN (N'Completed', N'Delivered')
        AND NOT EXISTS (
          SELECT 1
          FROM dbo.reviews r
          WHERE r.id_customer = @customerId
            AND r.id_product = @productId
            AND r.order_id = o.id
        )
      ORDER BY o.created_at DESC, o.id DESC
    `);

  if (availableOrder.recordset[0]) {
    return {
      canReview: true,
      canEdit: false,
      orderId: availableOrder.recordset[0].id,
      message: 'Bạn có thể đánh giá sản phẩm đã mua.',
    };
  }

  const existing = await pool.request()
    .input('productId', sql.Int, productId)
    .input('customerId', sql.Int, customerId)
    .query(`
      SELECT TOP 1 id, order_id, created_at
      FROM dbo.reviews
      WHERE id_customer = @customerId AND id_product = @productId
      ORDER BY created_at DESC, id DESC
    `);

  const review = existing.recordset[0] || null;
  if (review) {
    const createdAt = new Date(review.created_at);
    const canEdit = !Number.isNaN(createdAt.getTime()) && Date.now() - createdAt.getTime() <= 7 * 24 * 60 * 60 * 1000;
    return {
      canReview: false,
      canEdit,
      reviewId: review.id,
      orderId: review.order_id,
      message: canEdit
        ? 'Bạn có thể chỉnh sửa đánh giá trong vòng 7 ngày.'
        : 'Bạn đã đánh giá sản phẩm này. Chỉ có thể chỉnh sửa trong vòng 7 ngày kể từ khi gửi.',
    };
  }

  return {
    canReview: false,
    canEdit: false,
    message: 'Chỉ khách hàng đã mua sản phẩm và đơn hàng đã hoàn tất mới được đánh giá.',
  };
}

export async function upsertProductReview(productId, customerId, payload = {}) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const rating = Math.max(1, Math.min(5, Number(payload.rating || 0)));
  const title = normalizeText(payload.title || '').slice(0, 200) || null;
  const content = normalizeText(payload.content || '');
  const imageUrls = Array.isArray(payload.images) ? payload.images.map(normalizeText).filter(Boolean).slice(0, 5) : [];
  if (!rating) throw new Error('Vui lòng chọn số sao đánh giá');
  if (!content) throw new Error('Vui lòng nhập nội dung đánh giá');

  const product = await pool.request().input('productId', sql.Int, productId).query('SELECT TOP 1 id FROM dbo.products WHERE id = @productId');
  if (!product.recordset[0]) return null;

  const requestedOrderId = Number(payload.orderId || payload.order_id || 0) || null;
  const orderRequest = pool.request().input('productId', sql.Int, productId).input('customerId', sql.Int, customerId);
  if (requestedOrderId) orderRequest.input('orderId', sql.Int, requestedOrderId);
  const orderResult = await orderRequest.query(`
    SELECT TOP 1 o.id
    FROM dbo.orders o
    INNER JOIN dbo.order_items oi ON oi.id_order = o.id
    WHERE o.id_customer = @customerId
      AND oi.id_product = @productId
      AND o.status IN (N'Completed', N'Delivered')
      ${requestedOrderId ? 'AND o.id = @orderId' : ''}
      AND NOT EXISTS (
        SELECT 1 FROM dbo.reviews r
        WHERE r.id_customer = @customerId AND r.id_product = @productId AND r.order_id = o.id
      )
    ORDER BY o.created_at DESC, o.id DESC
  `);

  let orderId = orderResult.recordset[0]?.id || null;
  let reviewId = null;
  if (!orderId) {
    const existing = await pool.request()
      .input('productId', sql.Int, productId)
      .input('customerId', sql.Int, customerId)
      .query(`
        SELECT TOP 1 id, order_id, created_at
        FROM dbo.reviews
        WHERE id_customer = @customerId AND id_product = @productId
        ORDER BY created_at DESC, id DESC
      `);
    const row = existing.recordset[0] || null;
    if (!row) throw new Error('Bạn chỉ có thể đánh giá sản phẩm đã mua và đơn hàng đã hoàn tất');
    const createdAt = new Date(row.created_at);
    if (Number.isNaN(createdAt.getTime()) || Date.now() - createdAt.getTime() > 7 * 24 * 60 * 60 * 1000) {
      throw new Error('Bạn chỉ có thể chỉnh sửa đánh giá trong vòng 7 ngày kể từ khi gửi');
    }
    reviewId = row.id;
    orderId = row.order_id || null;
  }

  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const saved = await new sql.Request(transaction)
      .input('reviewId', sql.Int, reviewId)
      .input('orderId', sql.Int, orderId)
      .input('productId', sql.Int, productId)
      .input('customerId', sql.Int, customerId)
      .input('rating', sql.Int, rating)
      .input('title', sql.NVarChar, title)
      .input('content', sql.NVarChar, content)
      .query(`
        IF @reviewId IS NOT NULL
        BEGIN
          UPDATE dbo.reviews
          SET rating = @rating, title = @title, content = @content, status = N'published',
              review_status = N'visible', updated_at = SYSDATETIME()
          OUTPUT INSERTED.id
          WHERE id = @reviewId;
        END
        ELSE
        BEGIN
          INSERT INTO dbo.reviews (id_customer, id_product, order_id, rating, title, content, status, review_status)
          OUTPUT INSERTED.id
          VALUES (@customerId, @productId, @orderId, @rating, @title, @content, N'published', N'visible');
        END
      `);
    const savedId = saved.recordset[0]?.id;
    await new sql.Request(transaction).input('reviewId', sql.Int, savedId).query('DELETE FROM dbo.review_images WHERE review_id = @reviewId');
    for (const imageUrl of imageUrls) {
      await new sql.Request(transaction)
        .input('reviewId', sql.Int, savedId)
        .input('imageUrl', sql.NVarChar, imageUrl)
        .query('INSERT INTO dbo.review_images (review_id, image_url) VALUES (@reviewId, @imageUrl)');
    }
    await transaction.commit();
    return saved.recordset[0] || null;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getAdminReviews(filters = {}) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const request = pool.request()
    .input('search', sql.NVarChar, `%${normalizeText(filters.search)}%`)
    .input('rating', sql.Int, Number(filters.rating || 0))
    .input('productId', sql.Int, Number(filters.productId || 0))
    .input('customerId', sql.Int, Number(filters.customerId || 0));
  const result = await request.query(`
    SELECT r.id, r.id_product, r.id_customer, r.order_id, r.rating, r.title, r.content,
           COALESCE(r.review_status, CASE WHEN r.status = N'hidden' THEN N'hidden' ELSE N'visible' END) AS review_status,
           r.admin_reply, r.created_at, r.updated_at,
           c.full_name AS customer_name,
           p.name AS product_name
    FROM dbo.reviews r
    INNER JOIN dbo.customers c ON c.id = r.id_customer
    INNER JOIN dbo.products p ON p.id = r.id_product
    WHERE (@rating = 0 OR r.rating = @rating)
      AND (@productId = 0 OR r.id_product = @productId)
      AND (@customerId = 0 OR r.id_customer = @customerId)
      AND (@search = '%%' OR r.content LIKE @search OR r.title LIKE @search OR p.name LIKE @search OR c.full_name LIKE @search)
    ORDER BY r.created_at DESC, r.id DESC
  `);
  return attachImages(pool, result.recordset || []);
}

export async function updateReviewModeration(reviewId, payload = {}) {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const status = payload.review_status === 'hidden' ? 'hidden' : 'visible';
  const result = await pool.request()
    .input('reviewId', sql.Int, reviewId)
    .input('status', sql.NVarChar, status)
    .input('adminReply', sql.NVarChar, normalizeText(payload.admin_reply || '') || null)
    .query(`
      UPDATE dbo.reviews
      SET review_status = @status,
          status = CASE WHEN @status = N'hidden' THEN N'hidden' ELSE N'published' END,
          admin_reply = @adminReply,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id
      WHERE id = @reviewId
    `);
  return result.recordset[0] || null;
}

export async function getAdminReviewStats() {
  const pool = await getDbPool();
  await ensureReviewSchema(pool);
  const result = await pool.request().query(`
    SELECT rating
    FROM dbo.reviews
    WHERE COALESCE(review_status, CASE WHEN status = N'hidden' THEN N'hidden' ELSE N'visible' END) = N'visible'
  `);
  return summarize(result.recordset || []);
}
