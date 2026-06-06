import { getDbPool, sql } from '../config/database.js';

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeCode(value) {
  return normalizeText(value).toUpperCase();
}

function mapCoupon(row) {
  if (!row) return null;
  return {
    ...row,
    coupon_code: normalizeCode(row.coupon_code),
    name: normalizeText(row.name),
    description: normalizeText(row.description),
    discount_type: normalizeText(row.discount_type || 'percentage'),
    apply_type: normalizeText(row.apply_type || 'all'),
    status: normalizeText(row.status || 'active'),
    min_order_amount: Number(row.min_order_amount || 0),
    max_order_amount: row.max_order_amount === null || row.max_order_amount === undefined ? null : Number(row.max_order_amount),
    max_discount_amount: row.max_discount_amount === null || row.max_discount_amount === undefined ? null : Number(row.max_discount_amount),
    discount_value: Number(row.discount_value || 0),
    usage_limit: row.usage_limit === null || row.usage_limit === undefined ? 0 : Number(row.usage_limit),
    used_count: Number(row.used_count || 0),
    user_limit: Number(row.user_limit || 1),
    usage_records: Number(row.usage_records || 0),
  };
}

export async function ensureCouponSchema() {
  const pool = await getDbPool();

  await pool.request().query(`
    IF OBJECT_ID('dbo.coupons', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.coupons (
        id INT IDENTITY(1,1) PRIMARY KEY,
        coupon_code NVARCHAR(50) NOT NULL UNIQUE,
        name NVARCHAR(255) NOT NULL,
        description NVARCHAR(500) NULL,
        discount_type NVARCHAR(20) NOT NULL CONSTRAINT DF_coupons_discount_type DEFAULT N'percentage',
        discount_value DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupons_discount_value DEFAULT 0,
        min_order_amount DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupons_min_order_amount DEFAULT 0,
        max_order_amount DECIMAL(18,2) NULL,
        max_discount_amount DECIMAL(18,2) NULL,
        apply_type VARCHAR(20) NOT NULL CONSTRAINT DF_coupons_apply_type DEFAULT 'all',
        start_date DATETIME2 NULL,
        end_date DATETIME2 NULL,
        usage_limit INT NOT NULL CONSTRAINT DF_coupons_usage_limit DEFAULT 0,
        used_count INT NOT NULL CONSTRAINT DF_coupons_used_count DEFAULT 0,
        user_limit INT NOT NULL CONSTRAINT DF_coupons_user_limit DEFAULT 1,
        status NVARCHAR(20) NOT NULL CONSTRAINT DF_coupons_status DEFAULT N'active',
        created_at DATETIME2 NOT NULL CONSTRAINT DF_coupons_created_at DEFAULT SYSDATETIME(),
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_coupons_updated_at DEFAULT SYSDATETIME(),
        CONSTRAINT CK_coupons_type CHECK (discount_type IN (N'percentage', N'fixed')),
        CONSTRAINT CK_coupons_status CHECK (status IN (N'active', N'inactive')),
        CONSTRAINT CK_coupons_apply_type CHECK (apply_type IN ('all', 'category', 'product')),
        CONSTRAINT CK_coupons_value CHECK (discount_value > 0),
        CONSTRAINT CK_coupons_limits CHECK (used_count >= 0 AND (usage_limit IS NULL OR usage_limit >= 0)),
        CONSTRAINT CK_coupons_user_limit CHECK (user_limit >= 1)
      );
    END
  `);

  const statements = [
    "IF COL_LENGTH('dbo.coupons', 'coupon_code') IS NULL ALTER TABLE dbo.coupons ADD coupon_code NVARCHAR(50) NULL;",
    "IF COL_LENGTH('dbo.coupons', 'name') IS NULL ALTER TABLE dbo.coupons ADD name NVARCHAR(255) NULL;",
    "IF COL_LENGTH('dbo.coupons', 'description') IS NULL ALTER TABLE dbo.coupons ADD description NVARCHAR(500) NULL;",
    "IF COL_LENGTH('dbo.coupons', 'discount_type') IS NULL ALTER TABLE dbo.coupons ADD discount_type NVARCHAR(20) NOT NULL CONSTRAINT DF_coupons_discount_type_late DEFAULT N'percentage';",
    "IF COL_LENGTH('dbo.coupons', 'discount_value') IS NULL ALTER TABLE dbo.coupons ADD discount_value DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupons_discount_value_late DEFAULT 0;",
    "IF COL_LENGTH('dbo.coupons', 'min_order_amount') IS NULL ALTER TABLE dbo.coupons ADD min_order_amount DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupons_min_order_amount_late DEFAULT 0;",
    "IF COL_LENGTH('dbo.coupons', 'max_order_amount') IS NULL ALTER TABLE dbo.coupons ADD max_order_amount DECIMAL(18,2) NULL;",
    "IF COL_LENGTH('dbo.coupons', 'max_discount_amount') IS NULL ALTER TABLE dbo.coupons ADD max_discount_amount DECIMAL(18,2) NULL;",
    "IF COL_LENGTH('dbo.coupons', 'apply_type') IS NULL ALTER TABLE dbo.coupons ADD apply_type VARCHAR(20) NOT NULL CONSTRAINT DF_coupons_apply_type_late DEFAULT 'all';",
    "IF COL_LENGTH('dbo.coupons', 'start_date') IS NULL ALTER TABLE dbo.coupons ADD start_date DATETIME2 NULL;",
    "IF COL_LENGTH('dbo.coupons', 'end_date') IS NULL ALTER TABLE dbo.coupons ADD end_date DATETIME2 NULL;",
    "IF COL_LENGTH('dbo.coupons', 'usage_limit') IS NULL ALTER TABLE dbo.coupons ADD usage_limit INT NOT NULL CONSTRAINT DF_coupons_usage_limit_late DEFAULT 0;",
    "IF COL_LENGTH('dbo.coupons', 'used_count') IS NULL ALTER TABLE dbo.coupons ADD used_count INT NOT NULL CONSTRAINT DF_coupons_used_count_late DEFAULT 0;",
    "IF COL_LENGTH('dbo.coupons', 'user_limit') IS NULL ALTER TABLE dbo.coupons ADD user_limit INT NOT NULL CONSTRAINT DF_coupons_user_limit_late DEFAULT 1;",
    "IF COL_LENGTH('dbo.coupons', 'status') IS NULL ALTER TABLE dbo.coupons ADD status NVARCHAR(20) NOT NULL CONSTRAINT DF_coupons_status_late DEFAULT N'active';",
    "IF COL_LENGTH('dbo.coupons', 'created_at') IS NULL ALTER TABLE dbo.coupons ADD created_at DATETIME2 NOT NULL CONSTRAINT DF_coupons_created_at_late DEFAULT SYSDATETIME();",
    "IF COL_LENGTH('dbo.coupons', 'updated_at') IS NULL ALTER TABLE dbo.coupons ADD updated_at DATETIME2 NOT NULL CONSTRAINT DF_coupons_updated_at_late DEFAULT SYSDATETIME();",
  ];
  for (const statement of statements) await pool.request().query(statement);

  await pool.request().query(`
    IF OBJECT_ID('dbo.coupon_usages', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.coupon_usages (
        id INT IDENTITY(1,1) PRIMARY KEY,
        coupon_id INT NOT NULL,
        user_id INT NOT NULL,
        order_id INT NOT NULL,
        discount_amount DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupon_usages_discount_amount DEFAULT 0,
        status VARCHAR(20) NOT NULL CONSTRAINT DF_coupon_usages_status DEFAULT 'used',
        used_at DATETIME2 NOT NULL CONSTRAINT DF_coupon_usages_used_at DEFAULT SYSDATETIME(),
        CONSTRAINT FK_coupon_usages_coupons FOREIGN KEY (coupon_id) REFERENCES dbo.coupons(id),
        CONSTRAINT FK_coupon_usages_customers FOREIGN KEY (user_id) REFERENCES dbo.customers(id),
        CONSTRAINT FK_coupon_usages_orders FOREIGN KEY (order_id) REFERENCES dbo.orders(id),
        CONSTRAINT UQ_coupon_usage UNIQUE (order_id, coupon_id),
        CONSTRAINT CK_coupon_usages_status CHECK (status IN ('used', 'cancelled', 'refunded'))
      );
    END

    IF COL_LENGTH('dbo.coupon_usages', 'discount_amount') IS NULL
      ALTER TABLE dbo.coupon_usages ADD discount_amount DECIMAL(18,2) NOT NULL CONSTRAINT DF_coupon_usages_discount_amount_late DEFAULT 0;

    IF COL_LENGTH('dbo.coupon_usages', 'status') IS NULL
      ALTER TABLE dbo.coupon_usages ADD status VARCHAR(20) NOT NULL CONSTRAINT DF_coupon_usages_status_late DEFAULT 'used';

    IF COL_LENGTH('dbo.coupon_usages', 'used_at') IS NULL
      ALTER TABLE dbo.coupon_usages ADD used_at DATETIME2 NOT NULL CONSTRAINT DF_coupon_usages_used_at_late DEFAULT SYSDATETIME();

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_coupon_usages_coupon_id' AND object_id = OBJECT_ID('dbo.coupon_usages'))
      CREATE INDEX IX_coupon_usages_coupon_id ON dbo.coupon_usages(coupon_id);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_coupon_usages_user_id' AND object_id = OBJECT_ID('dbo.coupon_usages'))
      CREATE INDEX IX_coupon_usages_user_id ON dbo.coupon_usages(user_id);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_coupon_usages_order_id' AND object_id = OBJECT_ID('dbo.coupon_usages'))
      CREATE INDEX IX_coupon_usages_order_id ON dbo.coupon_usages(order_id);
  `);
}

function validatePayload(payload = {}) {
  const couponCode = normalizeCode(payload.coupon_code || payload.couponCode);
  const name = normalizeText(payload.name);
  const description = normalizeText(payload.description);
  const discountType = normalizeText(payload.discount_type || payload.discountType || 'percentage');
  const discountValue = Number(payload.discount_value ?? payload.discountValue ?? 0);
  const minOrder = Number(payload.min_order_amount ?? payload.minOrderAmount ?? 0);
  const maxOrder = payload.max_order_amount === '' || payload.max_order_amount === undefined ? null : Number(payload.max_order_amount ?? payload.maxOrderAmount ?? 0);
  const maxDiscount = payload.max_discount_amount === '' || payload.max_discount_amount === undefined ? null : Number(payload.max_discount_amount ?? payload.maxDiscountAmount ?? 0);
  const applyType = normalizeText(payload.apply_type || payload.applyType || 'all') || 'all';
  const usageLimit = Number(payload.usage_limit ?? payload.usageLimit ?? 0);
  const userLimit = Number(payload.user_limit ?? payload.userLimit ?? 1);
  const status = normalizeText(payload.status || 'active') || 'active';

  if (!couponCode) throw new Error('Vui lòng nhập mã coupon');
  if (!name) throw new Error('Vui lòng nhập tên coupon');
  if (!['percentage', 'fixed'].includes(discountType)) throw new Error('Loại giảm giá không hợp lệ');
  if (!['all', 'category', 'product'].includes(applyType)) throw new Error('apply_type không hợp lệ');
  if (discountValue <= 0) throw new Error('Giá trị giảm phải lớn hơn 0');
  if (discountType === 'percentage' && discountValue > 100) throw new Error('Giảm theo phần trăm không được vượt quá 100');
  if (minOrder < 0 || (maxOrder !== null && maxOrder < 0) || (maxDiscount !== null && maxDiscount < 0) || usageLimit < 0 || userLimit < 1) {
    throw new Error('Giá trị cấu hình coupon không hợp lệ');
  }
  if (!['active', 'inactive'].includes(status)) throw new Error('Trạng thái coupon không hợp lệ');

  return {
    coupon_code: couponCode,
    name,
    description,
    discount_type: discountType,
    discount_value: discountValue,
    min_order_amount: minOrder,
    max_order_amount: maxOrder,
    max_discount_amount: maxDiscount,
    apply_type: applyType,
    start_date: payload.start_date || payload.startDate || null,
    end_date: payload.end_date || payload.endDate || null,
    usage_limit: usageLimit,
    user_limit: userLimit,
    status,
  };
}

function buildBaseQuery(filters = {}) {
  const request = {
    where: ['1=1'],
    params: [],
  };
  if (filters.status) {
    request.where.push('c.status = @status');
    request.params.push(['status', sql.NVarChar, normalizeText(filters.status)]);
  }
  if (filters.search) {
    request.where.push('(c.coupon_code LIKE @search OR c.name LIKE @search OR c.description LIKE @search)');
    request.params.push(['search', sql.NVarChar, `%${normalizeText(filters.search)}%`]);
  }
  if (filters.startDate) {
    request.where.push('c.start_date >= @startDate');
    request.params.push(['startDate', sql.DateTime2, filters.startDate]);
  }
  if (filters.endDate) {
    request.where.push('c.end_date <= @endDate');
    request.params.push(['endDate', sql.DateTime2, filters.endDate]);
  }
  return request;
}

export async function getCoupons(filters = {}) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const requestMeta = buildBaseQuery(filters);

  const request = pool.request();
  requestMeta.params.forEach(([key, type, value]) => request.input(key, type, value));

  const result = await request.query(`
    SELECT c.*, COUNT(cu.id) AS usage_records
    FROM dbo.coupons c
    LEFT JOIN dbo.coupon_usages cu ON cu.coupon_id = c.id
    WHERE ${requestMeta.where.join(' AND ')}
    GROUP BY c.id, c.coupon_code, c.name, c.description, c.discount_type, c.discount_value,
      c.min_order_amount, c.max_order_amount, c.max_discount_amount, c.apply_type, c.start_date, c.end_date,
      c.usage_limit, c.used_count, c.user_limit, c.status, c.created_at, c.updated_at
    ORDER BY c.created_at DESC, c.id DESC
  `);

  return (result.recordset || []).map(mapCoupon);
}

export async function getCouponById(id) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request().input('id', sql.Int, id).query('SELECT TOP 1 * FROM dbo.coupons WHERE id = @id');
  return mapCoupon(result.recordset[0]);
}

export async function createCoupon(payload = {}) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const data = validatePayload(payload);

  const result = await pool.request()
    .input('coupon_code', sql.NVarChar, data.coupon_code)
    .input('name', sql.NVarChar, data.name)
    .input('description', sql.NVarChar, data.description)
    .input('discount_type', sql.NVarChar, data.discount_type)
    .input('discount_value', sql.Decimal(18, 2), data.discount_value)
    .input('min_order_amount', sql.Decimal(18, 2), data.min_order_amount)
    .input('max_order_amount', sql.Decimal(18, 2), data.max_order_amount)
    .input('max_discount_amount', sql.Decimal(18, 2), data.max_discount_amount)
    .input('apply_type', sql.VarChar(20), data.apply_type)
    .input('start_date', sql.DateTime2, data.start_date)
    .input('end_date', sql.DateTime2, data.end_date)
    .input('usage_limit', sql.Int, data.usage_limit)
    .input('user_limit', sql.Int, data.user_limit)
    .input('status', sql.NVarChar, data.status)
    .query(`
      INSERT INTO dbo.coupons (
        coupon_code, name, description, discount_type, discount_value, min_order_amount,
        max_order_amount, max_discount_amount, apply_type, start_date, end_date,
        usage_limit, used_count, user_limit, status, created_at, updated_at
      )
      OUTPUT INSERTED.*
      VALUES (
        @coupon_code, @name, @description, @discount_type, @discount_value, @min_order_amount,
        @max_order_amount, @max_discount_amount, @apply_type, @start_date, @end_date,
        @usage_limit, 0, @user_limit, @status, SYSDATETIME(), SYSDATETIME()
      )
    `);

  return mapCoupon(result.recordset[0]);
}

export async function updateCoupon(id, payload = {}) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const data = validatePayload(payload);

  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('coupon_code', sql.NVarChar, data.coupon_code)
    .input('name', sql.NVarChar, data.name)
    .input('description', sql.NVarChar, data.description)
    .input('discount_type', sql.NVarChar, data.discount_type)
    .input('discount_value', sql.Decimal(18, 2), data.discount_value)
    .input('min_order_amount', sql.Decimal(18, 2), data.min_order_amount)
    .input('max_order_amount', sql.Decimal(18, 2), data.max_order_amount)
    .input('max_discount_amount', sql.Decimal(18, 2), data.max_discount_amount)
    .input('apply_type', sql.VarChar(20), data.apply_type)
    .input('start_date', sql.DateTime2, data.start_date)
    .input('end_date', sql.DateTime2, data.end_date)
    .input('usage_limit', sql.Int, data.usage_limit)
    .input('user_limit', sql.Int, data.user_limit)
    .input('status', sql.NVarChar, data.status)
    .query(`
      UPDATE dbo.coupons
      SET coupon_code = @coupon_code,
          name = @name,
          description = @description,
          discount_type = @discount_type,
          discount_value = @discount_value,
          min_order_amount = @min_order_amount,
          max_order_amount = @max_order_amount,
          max_discount_amount = @max_discount_amount,
          apply_type = @apply_type,
          start_date = @start_date,
          end_date = @end_date,
          usage_limit = @usage_limit,
          user_limit = @user_limit,
          status = @status,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.*
      WHERE id = @id
    `);

  return mapCoupon(result.recordset[0]);
}

export async function deleteCoupon(id) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request().input('id', sql.Int, id).query(`
    UPDATE dbo.coupons
    SET status = N'inactive', updated_at = SYSDATETIME()
    OUTPUT INSERTED.*
    WHERE id = @id
  `);
  return mapCoupon(result.recordset[0]);
}

export async function countCouponUserUsage(couponId, userId) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request()
    .input('couponId', sql.Int, couponId)
    .input('userId', sql.Int, userId)
    .query("SELECT COUNT(*) AS total FROM dbo.coupon_usages WHERE coupon_id = @couponId AND user_id = @userId AND status = 'used'");
  return Number(result.recordset[0]?.total || 0);
}

export async function addCouponUsage({ couponId, userId, orderId, discountAmount = 0, status = 'used' }) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  await pool.request()
    .input('couponId', sql.Int, couponId)
    .input('userId', sql.Int, userId)
    .input('orderId', sql.Int, orderId)
    .input('discountAmount', sql.Decimal(18, 2), Number(discountAmount || 0))
    .input('status', sql.VarChar(20), status)
    .query(`
      INSERT INTO dbo.coupon_usages (coupon_id, user_id, order_id, discount_amount, status, used_at)
      VALUES (@couponId, @userId, @orderId, @discountAmount, @status, SYSDATETIME());

      UPDATE dbo.coupons
      SET used_count = used_count + 1,
          updated_at = SYSDATETIME()
      WHERE id = @couponId;
    `);
  return true;
}

export async function addCouponUsageInTransaction(transaction, { couponId, userId, orderId, discountAmount = 0, status = 'used' }) {
  const request = new sql.Request(transaction);
  await request
    .input('couponId', sql.Int, couponId)
    .input('userId', sql.Int, userId)
    .input('orderId', sql.Int, orderId)
    .input('discountAmount', sql.Decimal(18, 2), Number(discountAmount || 0))
    .input('status', sql.VarChar(20), status)
    .query(`
      INSERT INTO dbo.coupon_usages (coupon_id, user_id, order_id, discount_amount, status, used_at)
      VALUES (@couponId, @userId, @orderId, @discountAmount, @status, SYSDATETIME());

      UPDATE dbo.coupons
      SET used_count = used_count + 1,
          updated_at = SYSDATETIME()
      WHERE id = @couponId;
    `);
}

export async function validateCoupon({ couponCode, userId, orderTotal }) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const result = await pool.request()
    .input('couponCode', sql.NVarChar, normalizeCode(couponCode))
    .query('SELECT TOP 1 * FROM dbo.coupons WHERE coupon_code = @couponCode');

  const coupon = mapCoupon(result.recordset[0]);
  if (!coupon) return { valid: false, message: 'Mã giảm giá không tồn tại' };
  if (coupon.status !== 'active') return { valid: false, message: 'Mã giảm giá đã bị khóa' };

  const now = new Date();
  if ((coupon.start_date && new Date(coupon.start_date) > now) || (coupon.end_date && new Date(coupon.end_date) < now)) {
    return { valid: false, message: 'Mã giảm giá đã hết hạn' };
  }
  if (coupon.usage_limit > 0 && coupon.used_count >= coupon.usage_limit) return { valid: false, message: 'Mã đã hết lượt sử dụng' };

  const subtotal = Number(orderTotal || 0);
  if (subtotal < Number(coupon.min_order_amount || 0)) return { valid: false, message: 'Đơn hàng chưa đạt giá trị tối thiểu' };

  if (userId) {
    const userUsed = await countCouponUserUsage(coupon.id, Number(userId));
    if (coupon.user_limit > 0 && userUsed >= coupon.user_limit) return { valid: false, message: 'Bạn đã sử dụng mã này tối đa số lần cho phép' };
  }

  let discountAmount = 0;
  if (coupon.discount_type === 'percentage') {
    discountAmount = Math.round(subtotal * Number(coupon.discount_value || 0) / 100);
    if (coupon.max_discount_amount !== null && coupon.max_discount_amount !== undefined) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount_amount));
    }
  } else {
    discountAmount = Number(coupon.discount_value || 0);
  }
  discountAmount = Math.max(0, Math.min(discountAmount, subtotal));

  return {
    valid: true,
    coupon,
    discountAmount,
    finalAmount: Math.max(0, subtotal - discountAmount),
  };
}

export async function getCouponStats(filters = {}) {
  const pool = await getDbPool();
  await ensureCouponSchema();
  const request = pool.request();
  const conditions = ['1=1'];

  if (filters.status) {
    conditions.push('c.status = @status');
    request.input('status', sql.NVarChar, normalizeText(filters.status));
  }
  if (filters.search) {
    conditions.push('(c.coupon_code LIKE @search OR c.name LIKE @search OR c.description LIKE @search)');
    request.input('search', sql.NVarChar, `%${normalizeText(filters.search)}%`);
  }
  if (filters.startDate) {
    conditions.push('c.created_at >= @startDate');
    request.input('startDate', sql.DateTime2, filters.startDate);
  }
  if (filters.endDate) {
    conditions.push('c.created_at <= @endDate');
    request.input('endDate', sql.DateTime2, filters.endDate);
  }

  const result = await request.query(`
    SELECT
      COUNT(*) AS totalCoupons,
      SUM(CASE WHEN c.status = N'active' THEN 1 ELSE 0 END) AS activeCoupons,
      SUM(CASE WHEN c.end_date IS NOT NULL AND c.end_date < SYSDATETIME() THEN 1 ELSE 0 END) AS expiredCoupons,
      SUM(ISNULL(c.used_count, 0)) AS totalUsages
    FROM dbo.coupons c
    WHERE ${conditions.join(' AND ')};

    SELECT TOP 1 c.id, c.coupon_code, c.name, c.used_count
    FROM dbo.coupons c
    WHERE ${conditions.join(' AND ')}
    ORDER BY c.used_count DESC, c.id DESC;
  `);

  const overview = result.recordsets?.[0]?.[0] || {};
  const top = result.recordsets?.[1]?.[0] || null;

  return {
    totalCoupons: Number(overview.totalCoupons || 0),
    activeCoupons: Number(overview.activeCoupons || 0),
    expiredCoupons: Number(overview.expiredCoupons || 0),
    totalUsages: Number(overview.totalUsages || 0),
    mostUsedCoupon: top ? mapCoupon(top) : null,
  };
}
