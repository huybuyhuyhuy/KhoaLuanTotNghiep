import { addCartItemByVariant, getCartByUserId } from '../models/cartModel.js';

export async function getCart(req, res) {
  const cart = await getCartByUserId(req.user.id);
  return res.success('Lấy giỏ hàng thành công', cart);
}
export async function addItem(req, res, next) {
  try {
    const cart = await addCartItemByVariant(req.user.id, req.body);
    return res.success('Thêm sản phẩm vào giỏ hàng thành công', cart);
  } catch (error) {
    next(error);
  }
}
export async function updateQuantity(req, res) { return res.success('Cập nhật số lượng thành công'); }
export async function removeItem(req, res) { return res.success('Xóa sản phẩm khỏi giỏ hàng thành công'); }
export async function clearCart(req, res) { return res.success('Xóa giỏ hàng thành công'); }
