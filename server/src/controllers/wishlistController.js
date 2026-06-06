export async function getWishlist(req, res) { return res.success('Lấy danh sách yêu thích thành công', []); }
export async function addWishlist(req, res) { return res.success('Thêm vào yêu thích thành công'); }
export async function removeWishlist(req, res) { return res.success('Xóa khỏi yêu thích thành công'); }
