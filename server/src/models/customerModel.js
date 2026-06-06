import { getDbPool, sql } from '../config/database.js';

export async function ensureCustomerAuthColumns(pool = null) {
  const db = pool || await getDbPool();
  await db.request().query("IF COL_LENGTH('dbo.customers', 'email_verified') IS NULL ALTER TABLE dbo.customers ADD email_verified BIT NOT NULL CONSTRAINT DF_customers_email_verified DEFAULT 0;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'email_verified_at') IS NULL ALTER TABLE dbo.customers ADD email_verified_at DATETIME2 NULL;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'email_verification_token') IS NULL ALTER TABLE dbo.customers ADD email_verification_token NVARCHAR(255) NULL;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'email_verification_expires') IS NULL ALTER TABLE dbo.customers ADD email_verification_expires DATETIME2 NULL;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'auth_provider') IS NULL ALTER TABLE dbo.customers ADD auth_provider NVARCHAR(50) NOT NULL CONSTRAINT DF_customers_auth_provider DEFAULT N'local';");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'google_id') IS NULL ALTER TABLE dbo.customers ADD google_id NVARCHAR(255) NULL;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'password_reset_token') IS NULL ALTER TABLE dbo.customers ADD password_reset_token NVARCHAR(255) NULL;");
  await db.request().query("IF COL_LENGTH('dbo.customers', 'password_reset_expires') IS NULL ALTER TABLE dbo.customers ADD password_reset_expires DATETIME2 NULL;");
  await db.request().query(`
    IF OBJECT_ID('dbo.email_verifications', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.email_verifications (
        verification_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        token NVARCHAR(255) NOT NULL,
        expired_at DATETIME2 NOT NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_email_verifications_created_at DEFAULT SYSDATETIME(),
        is_used BIT NOT NULL CONSTRAINT DF_email_verifications_is_used DEFAULT 0,
        used_at DATETIME2 NULL,
        CONSTRAINT FK_email_verifications_customers FOREIGN KEY (user_id) REFERENCES dbo.customers(id)
      );
      CREATE UNIQUE INDEX IX_email_verifications_token ON dbo.email_verifications(token);
      CREATE INDEX IX_email_verifications_user_id ON dbo.email_verifications(user_id);
    END
  `);
  await db.request().query(`
    IF OBJECT_ID('dbo.pending_customer_registrations', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.pending_customer_registrations (
        id INT IDENTITY(1,1) PRIMARY KEY,
        full_name NVARCHAR(255) NOT NULL,
        email NVARCHAR(255) NOT NULL UNIQUE,
        phone NVARCHAR(30) NULL,
        gender NVARCHAR(10) NULL,
        birth_date DATE NULL,
        password_hash NVARCHAR(255) NOT NULL,
        otp_hash NVARCHAR(255) NOT NULL,
        otp_expires DATETIME2 NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        updated_at DATETIME2 NOT NULL DEFAULT SYSDATETIME()
      );
    END
  `);
}

export async function createCustomerEmailVerification(customerId, token, expiredAt) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('customerId', sql.Int, customerId)
    .input('token', sql.NVarChar, token)
    .input('expiredAt', sql.DateTime2, expiredAt)
    .query(`
      UPDATE dbo.email_verifications
      SET is_used = 1,
          used_at = COALESCE(used_at, SYSDATETIME())
      WHERE user_id = @customerId AND is_used = 0;

      INSERT INTO dbo.email_verifications (user_id, token, expired_at)
      OUTPUT INSERTED.verification_id, INSERTED.user_id, INSERTED.token, INSERTED.expired_at, INSERTED.created_at, INSERTED.is_used
      VALUES (@customerId, @token, @expiredAt);
    `);
  return result.recordset[0] || null;
}

export async function verifyCustomerEmailByVerificationToken(token) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
    const verificationResult = await new sql.Request(transaction)
      .input('token', sql.NVarChar, token)
      .query(`
        SELECT TOP 1 verification_id, user_id, expired_at, is_used
        FROM dbo.email_verifications WITH (UPDLOCK, HOLDLOCK)
        WHERE token = @token
      `);

    const verification = verificationResult.recordset[0] || null;
    if (!verification) {
      await transaction.rollback();
      return null;
    }

    if (verification.is_used) {
      const customerResult = await new sql.Request(transaction)
        .input('customerId', sql.Int, verification.user_id)
        .query(`
          SELECT TOP 1 id, customer_code, full_name, email, phone, gender, birth_date, avatar_url, password_hash, account_status, created_at,
                 email_verified, email_verified_at, auth_provider, google_id
          FROM dbo.customers
          WHERE id = @customerId AND is_deleted = 0 AND email_verified = 1
        `);
      await transaction.commit();
      return customerResult.recordset[0] || null;
    }

    if (new Date(verification.expired_at).getTime() < Date.now()) {
      await transaction.rollback();
      return null;
    }

    await new sql.Request(transaction)
      .input('verificationId', sql.Int, verification.verification_id)
      .query(`
        UPDATE dbo.email_verifications
        SET is_used = 1,
            used_at = SYSDATETIME()
        WHERE verification_id = @verificationId
      `);

    const customerResult = await new sql.Request(transaction)
      .input('customerId', sql.Int, verification.user_id)
      .query(`
        UPDATE dbo.customers
        SET email_verified = 1,
            email_verified_at = COALESCE(email_verified_at, SYSDATETIME()),
            email_verification_token = NULL,
            email_verification_expires = NULL,
            updated_at = SYSDATETIME()
        OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.password_hash, INSERTED.account_status, INSERTED.created_at,
               INSERTED.email_verified, INSERTED.email_verified_at, INSERTED.auth_provider, INSERTED.google_id
        WHERE id = @customerId AND is_deleted = 0
      `);

    await transaction.commit();
    return customerResult.recordset[0] || null;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

function normalizeGender(value) {
  const gender = String(value || 'other').trim().toLowerCase();
  if (['male', 'female', 'other'].includes(gender)) return gender;
  if (['nam', 'm', 'man'].includes(gender)) return 'male';
  if (['nu', 'nữ', 'female', 'f'].includes(gender)) return 'female';
  return 'other';
}

function normalizeStatusForUpdate(status, isDeleted) {
  const nextStatus = String(status || '').trim().toLowerCase();
  if (!nextStatus) return isDeleted ? 'hidden' : null;
  if (nextStatus === 'active') return 'active';
  if (nextStatus === 'locked') return 'locked';
  if (nextStatus === 'inactive') return 'inactive';
  if (nextStatus === 'hidden') return 'hidden';
  return null;
}

function mapCustomer(row) {
  if (!row) return null;
  const isDeleted = Boolean(row.is_deleted ?? row.IsDeleted ?? row.deleted ?? false);
  const rawStatus = row.Status ?? row.status ?? (isDeleted ? 'hidden' : 'active');
  return {
    id: row.CustomerId ?? row.id,
    code: row.CustomerCode ?? row.customer_code ?? row.code,
    userId: row.UserId ?? row.id,
    fullName: row.FullName ?? row.full_name,
    email: row.Email ?? row.email,
    phone: row.Phone ?? row.phone,
    gender: row.Gender ?? row.gender,
    birthDate: row.BirthDate ?? row.birth_date,
    avatarUrl: row.AvatarUrl ?? row.avatar_url,
    status: isDeleted ? 'hidden' : rawStatus,
    isDeleted,
    isLocked: String(rawStatus ?? '').toLowerCase() === 'locked',
    lockReason: row.LockReason ?? row.lock_reason ?? null,
    totalOrders: Number(row.TotalOrders ?? row.total_orders ?? 0),
    totalSpent: Number(row.TotalSpent ?? row.total_spent ?? 0),
    loyaltyPoints: Number(row.LoyaltyPoints ?? row.loyalty_points ?? 0),
    totalPointsEarned: Number(row.TotalPointsEarned ?? row.total_points_earned ?? 0),
    totalPointsUsed: Number(row.TotalPointsUsed ?? row.total_points_used ?? 0),
    rankName: row.rank_name ?? row.RankName,
    registeredAt: row.RegisteredAt ?? row.registered_at,
    emailVerified: Boolean(row.EmailVerified ?? row.email_verified ?? row.emailVerified ?? false),
    emailVerifiedAt: row.EmailVerifiedAt ?? row.email_verified_at ?? row.emailVerifiedAt ?? null,
    authProvider: row.AuthProvider ?? row.auth_provider ?? row.authProvider ?? 'local',
  };
}

export async function findCustomerByEmail(email) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request().input('email', sql.NVarChar, email).query(`
    SELECT TOP 1 id, customer_code, full_name, email, phone, gender, birth_date, avatar_url, password_hash, account_status, created_at,
           email_verified, email_verified_at, email_verification_token, email_verification_expires, auth_provider, google_id
    FROM dbo.customers
    WHERE email = @email AND is_deleted = 0
  `);
  return result.recordset[0] || null;
}

export async function findCustomerByVerificationToken(token) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request().input('token', sql.NVarChar, token).query(`
    SELECT TOP 1 id, customer_code, full_name, email, phone, gender, birth_date, avatar_url, password_hash, account_status, created_at,
           email_verified, email_verified_at, email_verification_token, email_verification_expires, auth_provider, google_id
    FROM dbo.customers
    WHERE email_verification_token = @token AND is_deleted = 0
  `);
  return result.recordset[0] || null;
}

export async function findCustomerByGoogleId(googleId) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request().input('googleId', sql.NVarChar, googleId).query(`
    SELECT TOP 1 id, customer_code, full_name, email, phone, gender, birth_date, avatar_url, password_hash, account_status, created_at,
           email_verified, email_verified_at, email_verification_token, email_verification_expires, auth_provider, google_id
    FROM dbo.customers
    WHERE google_id = @googleId AND is_deleted = 0
  `);
  return result.recordset[0] || null;
}

export async function createCustomerAccount({
  fullName,
  email,
  passwordHash,
  phone = '',
  gender = 'other',
  birthDate = null,
  emailVerified = false,
  verificationToken = null,
  verificationExpires = null,
  authProvider = 'local',
  googleId = null,
  avatarUrl = null,
}) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const exists = await pool.request()
    .input('email', sql.NVarChar, email)
    .query(`SELECT TOP 1 id FROM dbo.customers WHERE email = @email AND is_deleted = 0`);
  if (exists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');

  const codeResult = await pool.request().query(`SELECT TOP 1 customer_code FROM dbo.customers ORDER BY id DESC`);
  const lastCode = codeResult.recordset[0]?.customer_code || 'CUST-0000';
  const match = String(lastCode).match(/(\d+)$/);
  const nextCode = `CUST-${String(match ? Number(match[1]) + 1 : 1).padStart(4, '0')}`;

  const result = await pool.request()
    .input('code', sql.NVarChar, nextCode)
    .input('fullName', sql.NVarChar, fullName)
    .input('email', sql.NVarChar, email)
    .input('phone', sql.NVarChar, phone)
    .input('gender', sql.NVarChar, normalizeGender(gender))
    .input('birthDate', sql.Date, birthDate || null)
    .input('passwordHash', sql.NVarChar, passwordHash)
    .input('emailVerified', sql.Bit, emailVerified ? 1 : 0)
    .input('verificationToken', sql.NVarChar, verificationToken)
    .input('verificationExpires', sql.DateTime2, verificationExpires)
    .input('authProvider', sql.NVarChar, authProvider)
    .input('googleId', sql.NVarChar, googleId)
    .input('avatarUrl', sql.NVarChar, avatarUrl)
    .query(`
      INSERT INTO dbo.customers (customer_code, full_name, email, phone, gender, birth_date, password_hash, avatar_url, rank_id, total_spent, total_orders, loyalty_points, total_points_earned, total_points_used, account_status, is_deleted, deleted_at, last_order_at, created_at, updated_at, email_verified, email_verified_at, email_verification_token, email_verification_expires, auth_provider, google_id)
      OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.account_status, INSERTED.created_at,
             INSERTED.email_verified, INSERTED.email_verified_at, INSERTED.auth_provider, INSERTED.google_id
      VALUES (@code, @fullName, @email, @phone, @gender, @birthDate, @passwordHash, @avatarUrl, NULL, 0, 0, 0, 0, 0, N'active', 0, NULL, NULL, SYSDATETIME(), SYSDATETIME(), @emailVerified, CASE WHEN @emailVerified = 1 THEN SYSDATETIME() ELSE NULL END, @verificationToken, @verificationExpires, @authProvider, @googleId)
    `);

  return result.recordset[0] || null;
}

export async function verifyCustomerEmailByToken(token) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('token', sql.NVarChar, token)
    .query(`
      UPDATE dbo.customers
      SET email_verified = 1,
          email_verified_at = SYSDATETIME(),
          email_verification_token = NULL,
          email_verification_expires = NULL,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.password_hash, INSERTED.account_status, INSERTED.created_at,
             INSERTED.email_verified, INSERTED.email_verified_at, INSERTED.auth_provider, INSERTED.google_id
      WHERE email_verification_token = @token
        AND email_verification_expires >= SYSDATETIME()
        AND is_deleted = 0
    `);
  return result.recordset[0] || null;
}

export async function markCustomerEmailVerified(id, { googleId = null, avatarUrl = null, authProvider = 'google' } = {}) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('googleId', sql.NVarChar, googleId)
    .input('avatarUrl', sql.NVarChar, avatarUrl)
    .input('authProvider', sql.NVarChar, authProvider)
    .query(`
      UPDATE dbo.customers
      SET email_verified = 1,
          email_verified_at = COALESCE(email_verified_at, SYSDATETIME()),
          email_verification_token = NULL,
          email_verification_expires = NULL,
          auth_provider = @authProvider,
          google_id = COALESCE(@googleId, google_id),
          avatar_url = COALESCE(@avatarUrl, avatar_url),
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.password_hash, INSERTED.account_status, INSERTED.created_at,
             INSERTED.email_verified, INSERTED.email_verified_at, INSERTED.auth_provider, INSERTED.google_id
      WHERE id = @id AND is_deleted = 0
    `);
  return result.recordset[0] || null;
}

export async function setCustomerPasswordResetToken(email, token, expiresAt = null) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('email', sql.NVarChar, email)
    .input('token', sql.NVarChar, token)
    .input('expiresAt', sql.DateTime2, expiresAt || null)
    .query(`
      UPDATE dbo.customers
      SET password_reset_token = @token,
          password_reset_expires = COALESCE(@expiresAt, DATEADD(MINUTE, 30, SYSDATETIME())),
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.email, INSERTED.full_name, INSERTED.auth_provider
      WHERE email = @email AND is_deleted = 0 AND account_status = N'active'
    `);
  return result.recordset[0] || null;
}

export async function resetCustomerPasswordByToken(token, passwordHash) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('token', sql.NVarChar, token)
    .input('passwordHash', sql.NVarChar, passwordHash)
    .query(`
      UPDATE dbo.customers
      SET password_hash = @passwordHash,
          password_reset_token = NULL,
          password_reset_expires = NULL,
          email_verified = 1,
          email_verified_at = COALESCE(email_verified_at, SYSDATETIME()),
          auth_provider = CASE WHEN auth_provider = N'google' THEN auth_provider ELSE N'local' END,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.password_hash, INSERTED.account_status, INSERTED.created_at,
             INSERTED.email_verified, INSERTED.email_verified_at, INSERTED.auth_provider, INSERTED.google_id
      WHERE password_reset_token = @token
        AND (password_reset_expires IS NULL OR password_reset_expires >= DATEADD(HOUR, -8, SYSDATETIME()))
        AND is_deleted = 0
        AND account_status = N'active'
    `);
  return result.recordset[0] || null;
}

export async function createPendingCustomerRegistration({ fullName, email, passwordHash, phone = '', gender = 'other', birthDate = null, otpHash, otpExpires }) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('fullName', sql.NVarChar, fullName)
    .input('email', sql.NVarChar, email)
    .input('phone', sql.NVarChar, phone)
    .input('gender', sql.NVarChar, normalizeGender(gender))
    .input('birthDate', sql.Date, birthDate || null)
    .input('passwordHash', sql.NVarChar, passwordHash)
    .input('otpHash', sql.NVarChar, otpHash)
    .input('otpExpires', sql.DateTime2, otpExpires)
    .query(`
      MERGE dbo.pending_customer_registrations AS target
      USING (SELECT @email AS email) AS source
      ON target.email = source.email
      WHEN MATCHED THEN
        UPDATE SET full_name = @fullName,
                   phone = @phone,
                   gender = @gender,
                   birth_date = @birthDate,
                   password_hash = @passwordHash,
                   otp_hash = @otpHash,
                   otp_expires = @otpExpires,
                   attempts = 0,
                   updated_at = SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (full_name, email, phone, gender, birth_date, password_hash, otp_hash, otp_expires)
        VALUES (@fullName, @email, @phone, @gender, @birthDate, @passwordHash, @otpHash, @otpExpires)
      OUTPUT INSERTED.id, INSERTED.email, INSERTED.otp_expires;
    `);
  return result.recordset[0] || null;
}

export async function findPendingCustomerRegistration(email) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const result = await pool.request()
    .input('email', sql.NVarChar, email)
    .query(`
      SELECT TOP 1 id, full_name, email, phone, gender, birth_date, password_hash, otp_hash, otp_expires, attempts
      FROM dbo.pending_customer_registrations
      WHERE email = @email
    `);
  return result.recordset[0] || null;
}

export async function incrementPendingRegistrationAttempts(email) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  await pool.request()
    .input('email', sql.NVarChar, email)
    .query(`
      UPDATE dbo.pending_customer_registrations
      SET attempts = attempts + 1, updated_at = SYSDATETIME()
      WHERE email = @email
    `);
}

export async function deletePendingCustomerRegistration(email) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  await pool.request()
    .input('email', sql.NVarChar, email)
    .query('DELETE FROM dbo.pending_customer_registrations WHERE email = @email');
}

export async function getCustomers(query = {}) {
  const { search = '', status = '', rank = '', sortBy = 'registeredAt', sortDir = 'desc' } = query;
  const page = Math.max(1, Number(query.page || 1));
  const pageSize = Math.max(1, Math.min(100, Number(query.pageSize || query.limit || 10)));
  const offset = (page - 1) * pageSize;
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const orderMap = { registeredAt: 'u.created_at', totalSpent: 'u.total_spent', points: 'u.loyalty_points' };
  const orderBy = orderMap[sortBy] || 'u.created_at';
  const direction = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const baseWhere = `WHERE (@search = '' OR u.full_name LIKE @search OR u.email LIKE @search OR u.phone LIKE @search)
    AND (
      @status = ''
      OR (@status = N'hidden' AND u.is_deleted = 1)
      OR (@status <> N'hidden' AND u.is_deleted = 0 AND u.account_status = @status)
    )
    AND (@rank = '' OR r.rank_name = @rank)`;

  const data = await pool.request()
    .input('search', sql.NVarChar, `%${search}%`)
    .input('status', sql.NVarChar, status)
    .input('rank', sql.NVarChar, rank)
    .input('offset', sql.Int, offset)
    .input('pageSize', sql.Int, pageSize)
    .query(`
      SELECT COUNT(*) AS total
      FROM dbo.customers u
      LEFT JOIN dbo.customer_ranks r ON u.rank_id = r.id
      ${baseWhere};

      SELECT u.id AS CustomerId, u.customer_code AS CustomerCode, u.id AS UserId, u.full_name AS full_name, u.email AS email,
             u.phone AS phone, u.gender AS gender, u.birth_date AS birth_date, u.avatar_url AS avatar_url,
             u.account_status AS status, u.is_deleted AS is_deleted, u.total_orders AS total_orders, u.total_spent AS total_spent, u.loyalty_points AS loyalty_points,
             u.total_points_earned AS total_points_earned, u.total_points_used AS total_points_used,
             r.rank_name AS rank_name, u.created_at AS registered_at,
             u.email_verified AS email_verified, u.email_verified_at AS email_verified_at, u.auth_provider AS auth_provider
      FROM dbo.customers u
      LEFT JOIN dbo.customer_ranks r ON u.rank_id = r.id
      ${baseWhere}
      ORDER BY ${orderBy} ${direction}
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `);

  const total = Number(data.recordsets?.[0]?.[0]?.total || 0);
  const rows = data.recordsets?.[1] || [];
  return { items: rows.map(mapCustomer), total };
}

export async function recalculateCustomerMetrics(pool, customerId) {
  const agg = await pool.request().input('customerId', sql.Int, customerId).query(`
    SELECT
      COUNT(CASE WHEN status = N'Completed' THEN 1 END) AS completedOrders,
      COALESCE(SUM(CASE WHEN status = N'Completed' THEN total_amount ELSE 0 END), 0) AS totalSpent
    FROM dbo.orders
    WHERE id_customer = @customerId
  `);

  const metrics = agg.recordset[0] || { completedOrders: 0, totalSpent: 0 };
  const ranks = await getCustomerRanks();
  const totalSpent = Number(metrics.totalSpent || 0);
  const targetRank = [...ranks]
    .map((rank) => ({ ...rank, minSpent: Number(rank.min_spent || rank.minSpent || 0) }))
    .sort((a, b) => a.minSpent - b.minSpent)
    .filter((rank) => totalSpent >= rank.minSpent)
    .pop() || null;

  const rankId = targetRank ? Number(targetRank.id) : null;
  const rankName = targetRank ? targetRank.rank_name : 'Bronze';

  await pool.request()
    .input('customerId', sql.Int, customerId)
    .input('totalOrders', sql.Int, Number(metrics.completedOrders || 0))
    .input('totalSpent', sql.Decimal(18, 2), totalSpent)
    .input('rankId', sql.Int, rankId)
    .input('rankName', sql.NVarChar, rankName)
    .query(`
      UPDATE dbo.customers
      SET total_orders = @totalOrders,
          total_spent = @totalSpent,
          rank_id = @rankId,
          account_status = CASE WHEN is_deleted = 1 THEN N'inactive' ELSE account_status END,
          updated_at = SYSDATETIME()
      WHERE id = @customerId
    `);

  return { totalOrders: Number(metrics.completedOrders || 0), totalSpent, rankId, rankName };
}

export async function getCustomerById(id, includeDeleted = false) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  await recalculateCustomerMetrics(pool, id);
  const result = await pool.request().input('id', sql.Int, id).query(`
    SELECT u.id AS CustomerId, u.customer_code AS CustomerCode, u.id AS UserId, u.full_name AS FullName, u.email AS Email,
           u.phone AS Phone, u.gender AS Gender, u.birth_date AS BirthDate, u.avatar_url AS AvatarUrl,
           u.account_status AS Status, u.is_deleted AS is_deleted,
           u.total_orders AS TotalOrders, u.total_spent AS TotalSpent, u.loyalty_points AS LoyaltyPoints,
           u.total_points_earned AS TotalPointsEarned, u.total_points_used AS TotalPointsUsed,
           r.rank_name AS rank_name, u.created_at AS RegisteredAt,
           u.email_verified AS EmailVerified, u.email_verified_at AS EmailVerifiedAt, u.auth_provider AS AuthProvider
    FROM dbo.customers u
    LEFT JOIN dbo.customer_ranks r ON u.rank_id = r.id
    WHERE u.id = @id ${includeDeleted ? '' : 'AND u.is_deleted = 0'}
  `);
  const customer = result.recordset[0];
  if (!customer) return null;

  const addressRows = await pool.request().input('id', sql.Int, id).query(`
    SELECT id, recipient_name, recipient_phone, province, district, ward, street_address, address_detail, is_default, created_at, updated_at
    FROM dbo.customer_addresses
    WHERE id_customer = @id
    ORDER BY is_default DESC, id DESC
  `);

  const orders = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 20 id, order_code, created_at, total_amount, status, payment_method
    FROM dbo.orders
    WHERE id_customer = @id
    ORDER BY created_at DESC
  `);

  const activities = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 20 action_type, reason, created_at
    FROM dbo.customer_audit_logs
    WHERE id_customer = @id
    ORDER BY created_at DESC
  `);

  return {
    ...mapCustomer(customer),
    addresses: addressRows.recordset,
    orders: orders.recordset,
    activities: activities.recordset,
  };
}

export async function createCustomer(payload) {
  const pool = await getDbPool();
  await ensureCustomerAuthColumns(pool);
  const exists = await pool.request()
    .input('email', sql.NVarChar, payload.email)
    .input('phone', sql.NVarChar, payload.phone)
    .query(`SELECT TOP 1 id FROM dbo.customers WHERE is_deleted = 0 AND (email = @email OR phone = @phone)`);
  if (exists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');

  const codeResult = await pool.request().query(`SELECT TOP 1 customer_code FROM dbo.customers WHERE customer_code IS NOT NULL ORDER BY id DESC`);
  const lastCode = codeResult.recordset[0]?.customer_code || 'CUST-000';
  const match = String(lastCode).match(/(\d+)$/);
  const nextCode = `CUST-${String(match ? Number(match[1]) + 1 : 1).padStart(3, '0')}`;

  const result = await pool.request()
    .input('code', sql.NVarChar, nextCode)
    .input('fullName', sql.NVarChar, payload.fullName)
    .input('email', sql.NVarChar, payload.email)
    .input('phone', sql.NVarChar, payload.phone)
    .input('gender', sql.NVarChar, normalizeGender(payload.gender))
    .input('birthDate', sql.Date, payload.birthDate || null)
    .input('avatarUrl', sql.NVarChar, payload.avatarUrl || null)
    .input('passwordHash', sql.NVarChar, payload.passwordHash || null)
    .query(`
      INSERT INTO dbo.customers (customer_code, full_name, email, phone, gender, birth_date, avatar_url, password_hash, rank_id, total_spent, total_orders, loyalty_points, total_points_earned, total_points_used, account_status, is_deleted, deleted_at, last_order_at, created_at, updated_at, email_verified, email_verified_at, auth_provider)
      OUTPUT INSERTED.id AS CustomerId, INSERTED.customer_code AS CustomerCode, INSERTED.full_name AS FullName, INSERTED.email AS Email,
             INSERTED.phone AS Phone, INSERTED.gender AS Gender, INSERTED.birth_date AS BirthDate, INSERTED.avatar_url AS AvatarUrl,
             INSERTED.account_status AS Status,
             INSERTED.total_orders AS TotalOrders, INSERTED.total_spent AS TotalSpent, INSERTED.loyalty_points AS LoyaltyPoints,
             INSERTED.total_points_earned AS TotalPointsEarned, INSERTED.total_points_used AS TotalPointsUsed, INSERTED.created_at AS RegisteredAt,
             INSERTED.email_verified AS EmailVerified, INSERTED.email_verified_at AS EmailVerifiedAt, INSERTED.auth_provider AS AuthProvider
      VALUES (@code, @fullName, @email, @phone, @gender, @birthDate, @avatarUrl, @passwordHash, NULL, 0, 0, 0, 0, 0, N'active', 0, NULL, NULL, SYSDATETIME(), SYSDATETIME(), 1, SYSDATETIME(), N'local')
    `);

  return mapCustomer(result.recordset[0]);
}

export async function updateCustomer(id, payload) {
  const pool = await getDbPool();
  const oldCustomer = await getCustomerById(id, true);
  if (!oldCustomer) return null;

  const nextEmail = String(payload.email || '').trim();
  const nextPhone = String(payload.phone || '').trim();
  const nextAddress = String(payload.address || '').trim();
  const currentEmail = String(oldCustomer.email || '').trim();
  const currentPhone = String(oldCustomer.phone || '').trim();
  const currentAddress = String(oldCustomer.address || '').trim();

  if (nextEmail && nextEmail !== currentEmail) {
    const emailExists = await pool.request()
      .input('id', sql.Int, id)
      .input('email', sql.NVarChar, nextEmail)
      .query(`SELECT TOP 1 id FROM dbo.customers WHERE is_deleted = 0 AND id <> @id AND email = @email`);
    if (emailExists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');
  }

  if (nextPhone && nextPhone !== currentPhone) {
    const phoneExists = await pool.request()
      .input('id', sql.Int, id)
      .input('phone', sql.NVarChar, nextPhone)
      .query(`SELECT TOP 1 id FROM dbo.customers WHERE is_deleted = 0 AND id <> @id AND phone = @phone`);
    if (phoneExists.recordset.length) throw new Error('Email hoặc số điện thoại đã tồn tại');
  }

  const nextStatus = normalizeStatusForUpdate(payload.status, oldCustomer.isDeleted);
  const nextRankId = payload.rankId === '' || payload.rankId === null || payload.rankId === undefined ? null : Number(payload.rankId);

  await pool.request()
    .input('id', sql.Int, id)
    .input('fullName', sql.NVarChar, payload.fullName)
    .input('email', sql.NVarChar, nextEmail)
    .input('phone', sql.NVarChar, nextPhone)
    .input('gender', sql.NVarChar, normalizeGender(payload.gender))
    .input('birthDate', sql.Date, payload.birthDate || null)
    .input('avatarUrl', sql.NVarChar, payload.avatarUrl || null)
    .input('address', sql.NVarChar, nextAddress || null)
    .input('status', sql.NVarChar, nextStatus)
    .input('rankId', sql.Int, nextRankId)
    .query(`
      UPDATE dbo.customers
      SET full_name = @fullName,
          email = @email,
          phone = @phone,
          gender = @gender,
          birth_date = @birthDate,
          avatar_url = @avatarUrl,
          address = COALESCE(@address, address),
          account_status = COALESCE(@status, account_status),
          rank_id = COALESCE(@rankId, rank_id),
          is_deleted = CASE WHEN COALESCE(@status, account_status) = N'active' THEN 0 ELSE is_deleted END,
          deleted_at = CASE WHEN COALESCE(@status, account_status) = N'active' THEN NULL ELSE deleted_at END,
          updated_at = SYSDATETIME()
      WHERE id = @id
    `);

  const updated = await getCustomerById(id, true);
  await pool.request()
    .input('idCustomer', sql.Int, id)
    .input('action', sql.NVarChar, 'update')
    .input('oldData', sql.NVarChar, JSON.stringify(oldCustomer))
    .input('newData', sql.NVarChar, JSON.stringify(updated))
    .input('reason', sql.NVarChar, 'Cập nhật thông tin khách hàng')
    .input('createdBy', sql.Int, null)
    .query(`
      INSERT INTO dbo.customer_audit_logs (id_customer, action_type, old_data, new_data, reason, created_by)
      VALUES (@idCustomer, @action, @oldData, @newData, @reason, @createdBy)
    `);

  return updated;
}

export async function softDeleteCustomer(id, reason = null) {
  const pool = await getDbPool();
  const hasOrders = await pool.request().input('id', sql.Int, id).query(`SELECT TOP 1 id FROM dbo.orders WHERE id_customer = @id`);
  const oldCustomer = await getCustomerById(id);
  if (!oldCustomer) return null;

  await pool.request()
    .input('id', sql.Int, id)
    .input('reason', sql.NVarChar, reason)
    .query(`
      UPDATE dbo.customers
      SET is_deleted = 1,
          deleted_at = SYSDATETIME(),
          updated_at = SYSDATETIME(),
          account_status = N'hidden'
      WHERE id = @id AND is_deleted = 0
    `);

  await pool.request()
    .input('idCustomer', sql.Int, id)
    .input('action', sql.NVarChar, 'soft_delete')
    .input('oldData', sql.NVarChar, JSON.stringify(oldCustomer))
    .input('newData', sql.NVarChar, JSON.stringify({ ...oldCustomer, isDeleted: true }))
    .input('reason', sql.NVarChar, reason || (hasOrders.recordset.length ? 'Khách hàng đã có đơn hàng' : 'Xóa mềm khách hàng'))
    .input('createdBy', sql.Int, null)
    .query(`
      INSERT INTO dbo.customer_audit_logs (id_customer, action_type, old_data, new_data, reason, created_by)
      VALUES (@idCustomer, @action, @oldData, @newData, @reason, @createdBy)
    `);

  return true;
}

export async function lockCustomer(id, reason) {
  const pool = await getDbPool();
  const oldCustomer = await getCustomerById(id);
  if (!oldCustomer) return null;
  await pool.request()
    .input('id', sql.Int, id)
    .input('reason', sql.NVarChar, reason)
    .query(`
      UPDATE dbo.customers
      SET account_status = N'locked',
          updated_at = SYSDATETIME()
      WHERE id = @id AND is_deleted = 0
    `);
  return true;
}

export async function unlockCustomer(id) {
  const pool = await getDbPool();
  const oldCustomer = await getCustomerById(id);
  if (!oldCustomer) return null;
  await pool.request()
    .input('id', sql.Int, id)
    .query(`
      UPDATE dbo.customers
      SET account_status = N'active',
          updated_at = SYSDATETIME()
      WHERE id = @id AND is_deleted = 0
    `);
  return true;
}

export async function getCustomerRanks() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT id, rank_code, rank_name, min_spent, max_spent, discount_percent, created_at, updated_at
    FROM dbo.customer_ranks
    ORDER BY min_spent ASC, id ASC
  `);

  if (result.recordset && result.recordset.length) return result.recordset;

  return [
    { id: 1, rank_code: 'bronze', rank_name: 'Bronze', min_spent: 0, max_spent: 999999, discount_percent: 0 },
    { id: 2, rank_code: 'silver', rank_name: 'Silver', min_spent: 1000000, max_spent: 2999999, discount_percent: 5 },
    { id: 3, rank_code: 'gold', rank_name: 'Gold', min_spent: 3000000, max_spent: 6999999, discount_percent: 10 },
    { id: 4, rank_code: 'platinum', rank_name: 'Platinum', min_spent: 7000000, max_spent: null, discount_percent: 15 },
  ];
}

export async function createCustomerRank(payload) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('rankCode', sql.NVarChar, payload.rank_code)
    .input('rankName', sql.NVarChar, payload.rank_name)
    .input('minSpent', sql.Decimal(18, 2), Number(payload.min_spent || 0))
    .input('maxSpent', sql.Decimal(18, 2), payload.max_spent === '' || payload.max_spent === null || payload.max_spent === undefined ? null : Number(payload.max_spent))
    .input('discountPercent', sql.Decimal(5, 2), Number(payload.discount_percent || 0))
    .query(`
      INSERT INTO dbo.customer_ranks (rank_code, rank_name, min_spent, max_spent, discount_percent)
      OUTPUT INSERTED.id, INSERTED.rank_code, INSERTED.rank_name, INSERTED.min_spent, INSERTED.max_spent, INSERTED.discount_percent, INSERTED.created_at, INSERTED.updated_at
      VALUES (@rankCode, @rankName, @minSpent, @maxSpent, @discountPercent)
    `);
  return result.recordset[0] || null;
}

export async function updateCustomerRank(id, payload) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('rankCode', sql.NVarChar, payload.rank_code)
    .input('rankName', sql.NVarChar, payload.rank_name)
    .input('minSpent', sql.Decimal(18, 2), Number(payload.min_spent || 0))
    .input('maxSpent', sql.Decimal(18, 2), payload.max_spent === '' || payload.max_spent === null || payload.max_spent === undefined ? null : Number(payload.max_spent))
    .input('discountPercent', sql.Decimal(5, 2), Number(payload.discount_percent || 0))
    .query(`
      UPDATE dbo.customer_ranks
      SET rank_code = @rankCode,
          rank_name = @rankName,
          min_spent = @minSpent,
          max_spent = @maxSpent,
          discount_percent = @discountPercent,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.rank_code, INSERTED.rank_name, INSERTED.min_spent, INSERTED.max_spent, INSERTED.discount_percent, INSERTED.created_at, INSERTED.updated_at
      WHERE id = @id
    `);
  return result.recordset[0] || null;
}

export async function deleteCustomerRank(id) {
  const pool = await getDbPool();
  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.customer_ranks WHERE id = @id');
  return true;
}

export async function listCustomerAddresses(customerId) {
  const pool = await getDbPool();
  const result = await pool.request().input('customerId', sql.Int, customerId).query(`
    SELECT id, id_customer, recipient_name, recipient_phone, province, district, ward, street_address, address_detail, is_default, created_at, updated_at
    FROM dbo.customer_addresses
    WHERE id_customer = @customerId
    ORDER BY is_default DESC, id DESC
  `);
  return Array.isArray(result.recordset) ? result.recordset : [];
}

export async function createCustomerAddress(customerId, payload) {
  const pool = await getDbPool();
  const recipientName = String(payload.recipient_name || '').trim();
  const recipientPhone = String(payload.recipient_phone || '').trim();
  const province = String(payload.province || '').trim();
  const district = String(payload.district || '').trim();
  const ward = String(payload.ward || '').trim();
  const streetAddress = String(payload.street_address || '').trim();
  const addressDetail = String(payload.address_detail || '').trim();

  if (!recipientName) throw new Error('Vui lòng nhập người nhận');
  if (!recipientPhone) throw new Error('Vui lòng nhập số điện thoại');
  if (!province) throw new Error('Vui lòng nhập tỉnh/thành phố');
  if (!district) throw new Error('Vui lòng nhập quận/huyện');
  if (!ward) throw new Error('Vui lòng nhập phường/xã');
  if (!streetAddress) throw new Error('Vui lòng nhập địa chỉ chi tiết');

  const hasDefault = await pool.request().input('customerId', sql.Int, customerId).query(`SELECT TOP 1 id FROM dbo.customer_addresses WHERE id_customer = @customerId AND is_default = 1`);
  const shouldBeDefault = payload.is_default ? 1 : (hasDefault.recordset.length ? 0 : 1);

  if (shouldBeDefault) {
    await pool.request().input('customerId', sql.Int, customerId).query(`UPDATE dbo.customer_addresses SET is_default = 0 WHERE id_customer = @customerId`);
  }
  const result = await pool.request()
    .input('customerId', sql.Int, customerId)
    .input('recipientName', sql.NVarChar, recipientName)
    .input('recipientPhone', sql.NVarChar, recipientPhone)
    .input('province', sql.NVarChar, province)
    .input('district', sql.NVarChar, district)
    .input('ward', sql.NVarChar, ward)
    .input('streetAddress', sql.NVarChar, streetAddress)
    .input('addressDetail', sql.NVarChar, addressDetail || null)
    .input('isDefault', sql.Bit, shouldBeDefault ? 1 : 0)
    .query(`
      INSERT INTO dbo.customer_addresses (id_customer, recipient_name, recipient_phone, province, district, ward, street_address, address_detail, is_default)
      OUTPUT INSERTED.id, INSERTED.id_customer, INSERTED.recipient_name, INSERTED.recipient_phone, INSERTED.province, INSERTED.district, INSERTED.ward, INSERTED.street_address, INSERTED.address_detail, INSERTED.is_default, INSERTED.created_at, INSERTED.updated_at
      VALUES (@customerId, @recipientName, @recipientPhone, @province, @district, @ward, @streetAddress, @addressDetail, @isDefault)
    `);
  return result.recordset[0] || null;
}

export async function updateCustomerAddress(customerId, addressId, payload) {
  const pool = await getDbPool();
  const recipientName = String(payload.recipient_name || '').trim();
  const recipientPhone = String(payload.recipient_phone || '').trim();
  const province = String(payload.province || '').trim();
  const district = String(payload.district || '').trim();
  const ward = String(payload.ward || '').trim();
  const streetAddress = String(payload.street_address || '').trim();
  const addressDetail = String(payload.address_detail || '').trim();

  if (!recipientName) throw new Error('Vui lòng nhập người nhận');
  if (!recipientPhone) throw new Error('Vui lòng nhập số điện thoại');
  if (!province) throw new Error('Vui lòng nhập tỉnh/thành phố');
  if (!district) throw new Error('Vui lòng nhập quận/huyện');
  if (!ward) throw new Error('Vui lòng nhập phường/xã');
  if (!streetAddress) throw new Error('Vui lòng nhập địa chỉ chi tiết');

  const targetRow = await pool.request().input('customerId', sql.Int, customerId).input('addressId', sql.Int, addressId).query(`SELECT id, is_default FROM dbo.customer_addresses WHERE id = @addressId AND id_customer = @customerId`);
  if (!targetRow.recordset.length) return null;
  const shouldBeDefault = payload.is_default ? 1 : Number(targetRow.recordset[0].is_default) === 1 ? 1 : 0;

  if (payload.is_default) {
    await pool.request().input('customerId', sql.Int, customerId).query(`UPDATE dbo.customer_addresses SET is_default = 0 WHERE id_customer = @customerId`);
  }
  const result = await pool.request()
    .input('customerId', sql.Int, customerId)
    .input('addressId', sql.Int, addressId)
    .input('recipientName', sql.NVarChar, recipientName)
    .input('recipientPhone', sql.NVarChar, recipientPhone)
    .input('province', sql.NVarChar, province)
    .input('district', sql.NVarChar, district)
    .input('ward', sql.NVarChar, ward)
    .input('streetAddress', sql.NVarChar, streetAddress)
    .input('addressDetail', sql.NVarChar, addressDetail || null)
    .input('isDefault', sql.Bit, shouldBeDefault ? 1 : 0)
    .query(`
      UPDATE dbo.customer_addresses
      SET recipient_name = @recipientName,
          recipient_phone = @recipientPhone,
          province = @province,
          district = @district,
          ward = @ward,
          street_address = @streetAddress,
          address_detail = @addressDetail,
          is_default = @isDefault,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.id_customer, INSERTED.recipient_name, INSERTED.recipient_phone, INSERTED.province, INSERTED.district, INSERTED.ward, INSERTED.street_address, INSERTED.address_detail, INSERTED.is_default, INSERTED.created_at, INSERTED.updated_at
      WHERE id = @addressId AND id_customer = @customerId
    `);
  return result.recordset[0] || null;
}

export async function deleteCustomerAddress(customerId, addressId) {
  const pool = await getDbPool();
  await pool.request().input('customerId', sql.Int, customerId).input('addressId', sql.Int, addressId).query(`DELETE FROM dbo.customer_addresses WHERE id = @addressId AND id_customer = @customerId`);
  const remain = await pool.request().input('customerId', sql.Int, customerId).query(`SELECT TOP 1 id FROM dbo.customer_addresses WHERE id_customer = @customerId ORDER BY is_default DESC, id DESC`);
  if (remain.recordset.length) {
    await pool.request().input('id', sql.Int, remain.recordset[0].id).query(`UPDATE dbo.customer_addresses SET is_default = 1 WHERE id = @id`);
  }
  return true;
}

export async function setDefaultCustomerAddress(customerId, addressId) {
  const pool = await getDbPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await new sql.Request(transaction).input('customerId', sql.Int, customerId).query(`UPDATE dbo.customer_addresses SET is_default = 0 WHERE id_customer = @customerId`);
    const result = await new sql.Request(transaction).input('customerId', sql.Int, customerId).input('addressId', sql.Int, addressId).query(`UPDATE dbo.customer_addresses SET is_default = 1, updated_at = SYSDATETIME() OUTPUT INSERTED.id WHERE id = @addressId AND id_customer = @customerId`);
    if (!result.recordset.length) throw new Error('Không tìm thấy địa chỉ');
    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getCustomerStatistics() {
  const pool = await getDbPool();
  const summary = await pool.request().query(`
    SELECT
      COUNT(*) AS totalCustomers,
      SUM(CASE WHEN is_deleted = 0 AND account_status = N'active' THEN 1 ELSE 0 END) AS activeCustomers,
      SUM(CASE WHEN account_status = N'locked' THEN 1 ELSE 0 END) AS lockedCustomers,
      SUM(CASE WHEN MONTH(created_at) = MONTH(GETDATE()) AND YEAR(created_at) = YEAR(GETDATE()) THEN 1 ELSE 0 END) AS newThisMonth
    FROM dbo.customers
  `);

  const topSpent = await pool.request().query(`
    SELECT TOP 10 customer_code, full_name, total_spent, total_orders
    FROM dbo.customers
    WHERE is_deleted = 0
    ORDER BY total_spent DESC
  `);

  const topOrders = await pool.request().query(`
    SELECT TOP 10 customer_code, full_name, total_orders, total_spent
    FROM dbo.customers
    WHERE is_deleted = 0
    ORDER BY total_orders DESC
  `);

  return {
    ...summary.recordset[0],
    topSpent: topSpent.recordset,
    topOrders: topOrders.recordset,
  };
}
