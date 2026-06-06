import { getDbPool, sql } from '../config/database.js';

export async function findUserByEmail(email) {
  const pool = await getDbPool();
  const result = await pool.request().input('email', sql.NVarChar, email).query(`
    SELECT TOP 1 id, full_name, email, password_hash, status
    FROM dbo.users
    WHERE email = @email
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
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email
      VALUES (@fullName, @email, @passwordHash)
    `);
  return result.recordset[0];
}
