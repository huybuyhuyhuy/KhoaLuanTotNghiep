export default function notFound(req, res) {
  return res.status(404).json({ success: false, message: 'Không tìm thấy tài nguyên' });
}
