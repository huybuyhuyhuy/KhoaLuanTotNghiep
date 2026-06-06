import { getDbPool, sql } from '../config/database.js';

export async function getAllCategories() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT id, name, slug, created_at
    FROM dbo.categories
    ORDER BY id ASC
  `);
  return result.recordset;
}

export async function getCategoryById(id) {
  const pool = await getDbPool();
  const result = await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 id, name, slug, created_at
    FROM dbo.categories
    WHERE id = @id
  `);
  return result.recordset[0] || null;
}

export async function createCategory({ name, slug }) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('name', sql.NVarChar, name)
    .input('slug', sql.NVarChar, slug)
    .query(`
      INSERT INTO dbo.categories (name, slug)
      OUTPUT INSERTED.id, INSERTED.name, INSERTED.slug, INSERTED.created_at
      VALUES (@name, @slug)
    `);
  return result.recordset[0] || null;
}

export async function updateCategory(id, { name, slug }) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('name', sql.NVarChar, name)
    .input('slug', sql.NVarChar, slug)
    .query(`
      UPDATE dbo.categories
      SET name = @name,
          slug = @slug
      OUTPUT INSERTED.id, INSERTED.name, INSERTED.slug, INSERTED.created_at
      WHERE id = @id
    `);
  return result.recordset[0] || null;
}

export async function deleteCategory(id) {
  const pool = await getDbPool();
  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.categories WHERE id = @id');
  return true;
}
