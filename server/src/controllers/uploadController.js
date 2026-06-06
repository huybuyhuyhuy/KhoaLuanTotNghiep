import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const productUploadRoot = path.resolve(__dirname, '../../uploads/products');
const avatarUploadRoot = path.resolve(__dirname, '../../uploads/avatars');
const maxFileSize = 5 * 1024 * 1024;

const mimeExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function getBoundary(contentType = '') {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  return match ? (match[1] || match[2]) : '';
}

function splitBuffer(buffer, separator) {
  const parts = [];
  let start = 0;
  let index = buffer.indexOf(separator, start);
  while (index !== -1) {
    parts.push(buffer.subarray(start, index));
    start = index + separator.length;
    index = buffer.indexOf(separator, start);
  }
  parts.push(buffer.subarray(start));
  return parts;
}

function cleanFileName(name = '') {
  return String(name).replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(0, 80);
}

async function readRequestBuffer(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxFileSize + 1024 * 100) {
      const error = new Error('Ảnh không được vượt quá 5MB');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parseMultipartImage(buffer, boundary) {
  const boundaryBuffer = Buffer.from(`--${boundary}`);
  const parts = splitBuffer(buffer, boundaryBuffer);

  for (const rawPart of parts) {
    let part = rawPart;
    if (part.subarray(0, 2).toString() === '\r\n') part = part.subarray(2);
    if (part.subarray(part.length - 2).toString() === '\r\n') part = part.subarray(0, part.length - 2);
    if (!part.length || part.toString('latin1').startsWith('--')) continue;

    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd === -1) continue;

    const headerText = part.subarray(0, headerEnd).toString('utf8');
    const body = part.subarray(headerEnd + 4);
    const disposition = headerText.match(/content-disposition:\s*([^\r\n]+)/i)?.[1] || '';
    const contentType = headerText.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim().toLowerCase() || '';
    const filename = disposition.match(/filename="([^"]+)"/i)?.[1] || '';

    if (!filename) continue;
    if (!Object.prototype.hasOwnProperty.call(mimeExtensions, contentType)) {
      const error = new Error('Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF');
      error.statusCode = 400;
      throw error;
    }
    if (!body.length) {
      const error = new Error('File ảnh không hợp lệ');
      error.statusCode = 400;
      throw error;
    }
    if (body.length > maxFileSize) {
      const error = new Error('Ảnh không được vượt quá 5MB');
      error.statusCode = 413;
      throw error;
    }

    return { filename, contentType, buffer: body };
  }

  const error = new Error('Vui lòng chọn file ảnh');
  error.statusCode = 400;
  throw error;
}

async function saveUploadedImage(req, res, next, uploadRoot, publicPath, successMessage) {
  try {
    const boundary = getBoundary(req.headers['content-type']);
    if (!boundary) return res.fail('Dữ liệu upload không hợp lệ', 400);

    const requestBuffer = await readRequestBuffer(req);
    const file = parseMultipartImage(requestBuffer, boundary);
    const ext = mimeExtensions[file.contentType] || path.extname(file.filename).toLowerCase() || '.jpg';
    const safeOriginalName = cleanFileName(path.basename(file.filename, path.extname(file.filename)));
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}-${safeOriginalName}${ext}`;
    const absolutePath = path.join(uploadRoot, fileName);

    await fs.mkdir(uploadRoot, { recursive: true });
    await fs.writeFile(absolutePath, file.buffer);

    const relativeUrl = `${publicPath}/${fileName}`;
    const publicUrl = `${req.protocol}://${req.get('host')}${relativeUrl}`;
    return res.success('Upload ảnh thành công', {
      url: publicUrl,
      image_url: publicUrl,
      relative_url: relativeUrl,
      filename: fileName,
    }, null, 201);
  } catch (error) {
    if (error.statusCode) return res.fail(error.message, error.statusCode);
    next(error);
  }
}

export async function uploadImage(req, res, next) {
  return saveUploadedImage(req, res, next, productUploadRoot, '/uploads/products', 'Upload ảnh thành công');
}

export async function uploadAvatar(req, res, next) {
  return saveUploadedImage(req, res, next, avatarUploadRoot, '/uploads/avatars', 'Upload ảnh đại diện thành công');
}
