import { getDbPool, sql } from '../config/database.js';

function normalizeText(value) {
  return String(value || '').trim();
}

function isActiveBanner(row) {
  const status = normalizeText(row?.status).toLowerCase();
  if (status && !['active', '1', 'true', 'visible'].includes(status)) return false;

  const now = new Date();
  const start = row?.start_date ? new Date(row.start_date) : null;
  const end = row?.end_date ? new Date(row.end_date) : null;
  if (end && !Number.isNaN(end.getTime())) end.setHours(23, 59, 59, 999);

  if (start && !Number.isNaN(start.getTime()) && start > now) return false;
  if (end && !Number.isNaN(end.getTime()) && end < now) return false;
  return true;
}

function mapBanner(row) {
  return {
    ...row,
    title: normalizeText(row.title),
    image_url: normalizeText(row.image_url),
    link_url: normalizeText(row.link_url),
    position: normalizeText(row.position),
    status: normalizeText(row.status),
  };
}

export async function getBanners() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT id, title, image_url, link_url, position, status, start_date, end_date, created_at, updated_at
    FROM dbo.banners
    ORDER BY ISNULL(updated_at, created_at) DESC, id DESC
  `);

  return (result.recordset || []).filter(isActiveBanner).map(mapBanner);
}

export async function getAdminBanners() {
  const pool = await getDbPool();
  const result = await pool.request().query(`
    SELECT id, title, image_url, link_url, position, status, start_date, end_date, created_at, updated_at
    FROM dbo.banners
    ORDER BY ISNULL(updated_at, created_at) DESC, id DESC
  `);
  return (result.recordset || []).map(mapBanner);
}

export async function createBanner(payload = {}) {
  const pool = await getDbPool();
  const request = pool.request()
    .input('title', sql.NVarChar, normalizeText(payload.title))
    .input('image_url', sql.NVarChar, normalizeText(payload.image_url))
    .input('link_url', sql.NVarChar, normalizeText(payload.link_url))
    .input('position', sql.NVarChar, normalizeText(payload.position) || 'hero')
    .input('status', sql.NVarChar, normalizeText(payload.status) || 'active')
    .input('start_date', sql.DateTime2, payload.start_date || null)
    .input('end_date', sql.DateTime2, payload.end_date || null);

  const result = await request.query(`
    INSERT INTO dbo.banners (title, image_url, link_url, position, status, start_date, end_date)
    OUTPUT INSERTED.id, INSERTED.title, INSERTED.image_url, INSERTED.link_url, INSERTED.position, INSERTED.status, INSERTED.start_date, INSERTED.end_date, INSERTED.created_at, INSERTED.updated_at
    VALUES (@title, @image_url, @link_url, @position, @status, @start_date, @end_date)
  `);

  return mapBanner(result.recordset[0]);
}

export async function updateBanner(id, payload = {}) {
  const pool = await getDbPool();
  const request = pool.request()
    .input('id', sql.Int, id)
    .input('title', sql.NVarChar, normalizeText(payload.title))
    .input('image_url', sql.NVarChar, normalizeText(payload.image_url))
    .input('link_url', sql.NVarChar, normalizeText(payload.link_url))
    .input('position', sql.NVarChar, normalizeText(payload.position) || 'hero')
    .input('status', sql.NVarChar, normalizeText(payload.status) || 'active')
    .input('start_date', sql.DateTime2, payload.start_date || null)
    .input('end_date', sql.DateTime2, payload.end_date || null);

  const result = await request.query(`
    UPDATE dbo.banners
    SET title = @title,
        image_url = @image_url,
        link_url = @link_url,
        position = @position,
        status = @status,
        start_date = @start_date,
        end_date = @end_date,
        updated_at = SYSDATETIME()
    OUTPUT INSERTED.id, INSERTED.title, INSERTED.image_url, INSERTED.link_url, INSERTED.position, INSERTED.status, INSERTED.start_date, INSERTED.end_date, INSERTED.created_at, INSERTED.updated_at
    WHERE id = @id
  `);

  return result.recordset[0] ? mapBanner(result.recordset[0]) : null;
}

export async function deleteBanner(id) {
  const pool = await getDbPool();
  await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.banners WHERE id = @id');
  return true;
}
