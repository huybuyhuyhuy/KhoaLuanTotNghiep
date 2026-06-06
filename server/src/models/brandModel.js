import { getDbPool, sql } from '../config/database.js';

function normalizeSlug(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeSupplierId(payload = {}) {
  const rawValue = payload.id_supplier ?? payload.supplierId ?? payload.idSupplier;
  if (rawValue === '' || rawValue === null || rawValue === undefined) return null;

  const value = Number(rawValue);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function mapBrand(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    id_supplier: row.id_supplier ?? null,
    supplier_id: row.id_supplier ?? null,
    supplierId: row.id_supplier ?? null,
    supplier_name: row.supplier_name ?? null,
    supplierName: row.supplier_name ?? null,
  };
}

async function isDuplicateBrand({ id = null, name, slug }) {
  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('name', sql.NVarChar, name)
    .input('slug', sql.NVarChar, slug)
    .query(`
      SELECT TOP 1 id
      FROM dbo.brands
      WHERE (LOWER(name) = LOWER(@name) OR LOWER(slug) = LOWER(@slug))
      ${id ? 'AND id <> @id' : ''}
    `);
  return Boolean(result.recordset[0]);
}

export async function getBrands(query = {}) {
  const pool = await getDbPool();
  const supplierId = query.supplier_id || query.supplierId || query.id_supplier || '';
  const request = pool.request().input('supplierId', sql.Int, supplierId ? Number(supplierId) : null);
  const result = await request.query(`
    SELECT b.id, b.name, b.slug, b.id_supplier, s.name AS supplier_name
    FROM dbo.brands b
    LEFT JOIN dbo.suppliers s ON s.id = b.id_supplier
    WHERE (@supplierId IS NULL OR b.id_supplier = @supplierId)
    ORDER BY b.id DESC
  `);
  return result.recordset.map(mapBrand);
}

export async function createBrand(payload) {
  const { name, slug } = payload || {};
  const normalizedName = String(name || '').trim();
  const normalizedSlug = normalizeSlug(slug || normalizedName);
  const supplierId = normalizeSupplierId(payload);
  if (!normalizedName) return null;
  if (await isDuplicateBrand({ name: normalizedName, slug: normalizedSlug })) {
    const error = new Error('Tên thương hiệu hoặc slug đã tồn tại');
    error.statusCode = 409;
    throw error;
  }

  const pool = await getDbPool();
  const result = await pool.request()
    .input('name', sql.NVarChar, normalizedName)
    .input('slug', sql.NVarChar, normalizedSlug)
    .input('supplierId', sql.Int, supplierId)
    .query(`
      INSERT INTO dbo.brands (name, slug, id_supplier)
      OUTPUT INSERTED.id, INSERTED.name, INSERTED.slug, INSERTED.id_supplier
      VALUES (@name, @slug, @supplierId)
    `);
  return mapBrand(result.recordset[0]);
}

export async function updateBrand(id, payload) {
  const { name, slug } = payload || {};
  const normalizedName = String(name || '').trim();
  const normalizedSlug = normalizeSlug(slug || normalizedName);
  const supplierId = normalizeSupplierId(payload);
  if (!normalizedName) return null;
  if (await isDuplicateBrand({ id, name: normalizedName, slug: normalizedSlug })) {
    const error = new Error('Tên thương hiệu hoặc slug đã tồn tại');
    error.statusCode = 409;
    throw error;
  }

  const pool = await getDbPool();
  const result = await pool.request()
    .input('id', sql.Int, id)
    .input('name', sql.NVarChar, normalizedName)
    .input('slug', sql.NVarChar, normalizedSlug)
    .input('supplierId', sql.Int, supplierId)
    .query(`
      UPDATE dbo.brands
      SET name = @name,
          slug = @slug,
          id_supplier = @supplierId,
          updated_at = SYSDATETIME()
      OUTPUT INSERTED.id, INSERTED.name, INSERTED.slug, INSERTED.id_supplier
      WHERE id = @id
    `);
  return mapBrand(result.recordset[0]);
}

export async function deleteBrand(id) {
  const pool = await getDbPool();
  const usageResult = await pool.request()
    .input('id', sql.Int, id)
    .query(`
      SELECT COUNT(*) AS total
      FROM dbo.products
      WHERE id_brand = @id
    `);

  const totalProducts = Number(usageResult.recordset[0]?.total || 0);
  if (totalProducts > 0) {
    const error = new Error('Không thể xoá thương hiệu vì còn sản phẩm đang sử dụng thương hiệu này');
    error.statusCode = 400;
    throw error;
  }

  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.brands WHERE id = @id');
  return true;
}
