export default function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err?.message || err);
  if (err?.stack) console.error(err.stack);
  if (res.headersSent) return next(err);
  const message = process.env.NODE_ENV === 'development'
    ? (err?.message || 'Lỗi máy chủ nội bộ')
    : 'Lỗi máy chủ nội bộ';
  return res.status(500).json({ success: false, message });
}
