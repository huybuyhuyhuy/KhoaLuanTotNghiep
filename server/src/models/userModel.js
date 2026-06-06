import { getDbPool, sql } from '../config/database.js';

export async function findUserByEmail(email) {
  const pool = await getDbPool();
  const result = await pool.request().input('email', sql.NVarChar, email).query(`
    SELECT TOP 1 id, full_name, email, password_hash, role, status, phone, created_at
    FROM dbo.users
    WHERE email = @email
  `);
  return result.recordset[0] || null;
}

export async function findUserById(id) {
  const pool = await getDbPool();
  const result = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 id, full_name, email, role, status, phone, created_at
    FROM dbo.users
    WHERE id = @id
  `);
  return result.recordset[0] || null;
}

export async function createUser({ fullName, email, passwordHash }) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('fullName', sql.NVarChar, fullName)
    .input('email', sql.NVarChar, email)
    .input('passwordHash', sql.NVarChar, passwordHash)
    .query(`
      INSERT INTO dbo.users (full_name, email, password_hash)
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role, INSERTED.status, INSERTED.phone, INSERTED.created_at
      VALUES (@fullName, @email, @passwordHash)
    `);
  return result.recordset[0];
}

export async function updateUserById(id, { fullName, email, phone }) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('fullName', sql.NVarChar, fullName)
    .input('email', sql.NVarChar, email)
    .input('phone', sql.NVarChar, phone || null)
    .query(`
      UPDATE dbo.users
      SET full_name = @fullName,
          email = @email,
          phone = @phone
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role, INSERTED.status, INSERTED.phone, INSERTED.created_at
      WHERE id = @id
    `);
  return result.recordset[0] || null;
}

export async function updateUserPasswordById(id, passwordHash) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('passwordHash', sql.NVarChar, passwordHash)
    .query(`
      UPDATE dbo.users
      SET password_hash = @passwordHash
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.status, INSERTED.phone, INSERTED.created_at
      WHERE id = @id
    `);
  return result.recordset[0] || null;
}
