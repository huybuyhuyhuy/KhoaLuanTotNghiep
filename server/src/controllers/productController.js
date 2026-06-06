import { createProduct, deleteProduct, getMaterials, getProductById, getProductFullById, getProducts, getProductVariantBySelection, getProductVariants, updateProduct } from '../models/productModel.js';
import { getAdminReviews, getAdminReviewStats, getProductReviewEligibility, getProductReviews, getProductReviewStats, updateReviewModeration, upsertProductReview } from '../models/reviewModel.js';

export async function listProducts(req, res, next) {
  try {
    const result = await getProducts(req.query);
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 12);
    return res.success('Lấy danh sách sản phẩm thành công', result.items, { page, limit, total: result.total });
  } catch (error) {
    next(error);
  }
}

export async function getProductDetail(req, res, next) {
  try {
    const product = await getProductById(Number(req.params.id));
    if (!product) return res.fail('Không tìm thấy sản phẩm', 404);
    return res.success('Lấy chi tiết sản phẩm thành công', product);
  } catch (error) {
    next(error);
  }
}

export async function getProductFullDetail(req, res, next) {
  try {
    const product = await getProductFullById(Number(req.params.id));
    if (!product) return res.fail('KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m', 404);
    return res.success('Láº¥y thÃ´ng tin sáº£n pháº©m kÃ¨m thÆ°Æ¡ng hiá»‡u vÃ  nhÃ  cung cáº¥p thÃ nh cÃ´ng', product);
  } catch (error) {
    next(error);
  }
}

export async function listProductVariants(req, res, next) {
  try {
    const variants = await getProductVariants(Number(req.params.id));
    return res.success('Lấy danh sách biến thể sản phẩm thành công', variants);
  } catch (error) {
    next(error);
  }
}

export async function getProductVariantSelection(req, res, next) {
  try {
    const { size, color } = req.query;
    if (!size || !color) return res.fail('Vui lòng chọn size và màu', 400);
    const variant = await getProductVariantBySelection(Number(req.params.id), size, color);
    if (!variant) return res.fail('Biến thể sản phẩm không tồn tại', 404);
    return res.success('Lấy biến thể sản phẩm thành công', variant);
  } catch (error) {
    next(error);
  }
}

export async function listProductReviews(req, res, next) {
  try {
    const reviews = await getProductReviews(Number(req.params.id), req.query);
    const summary = await getProductReviewStats(Number(req.params.id));
    return res.success('Lấy danh sách đánh giá sản phẩm thành công', {
      items: reviews,
      ...summary,
    });
  } catch (error) {
    next(error);
  }
}

export async function getProductReviewEligibilityHandler(req, res, next) {
  try {
    if (req.user?.role !== 'customer') return res.fail('Chỉ khách hàng mới được đánh giá sản phẩm', 403);
    const result = await getProductReviewEligibility(Number(req.params.id), Number(req.user.id));
    return res.success('Kiểm tra quyền đánh giá sản phẩm thành công', result);
  } catch (error) {
    next(error);
  }
}

export async function submitProductReview(req, res, next) {
  try {
    if (req.user?.role !== 'customer') return res.fail('Chỉ khách hàng mới được bình luận sản phẩm', 403);
    const review = await upsertProductReview(Number(req.params.id), Number(req.user.id), req.body);
    if (!review) return res.fail('Không tìm thấy sản phẩm', 404);
    const reviews = await getProductReviews(Number(req.params.id));
    const summary = await getProductReviewStats(Number(req.params.id));
    return res.success('Gửi đánh giá sản phẩm thành công', {
      items: reviews,
      ...summary,
    });
  } catch (error) {
    return res.fail(error?.message || 'Không thể gửi đánh giá sản phẩm', 400);
  }
}

export async function listMaterials(req, res, next) {
  try {
    const materials = await getMaterials();
    return res.success('Lấy danh sách chất liệu thành công', materials);
  } catch (error) {
    next(error);
  }
}

function isUniqueConstraintError(error) {
  return error?.number === 2627 || error?.number === 2601 || /UNIQUE KEY constraint/i.test(error?.message || '');
}

export async function createProductHandler(req, res, next) {
  try {
    const product = await createProduct(req.body);
    if (!product) return res.fail('Không thể tạo sản phẩm', 400);
    return res.success('Tạo sản phẩm thành công', product, null, 201);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.fail('SKU bị trùng, vui lòng nhập SKU khác', 409);
    }
    next(error);
  }
}

export async function updateProductHandler(req, res, next) {
  try {
    const product = await updateProduct(Number(req.params.id), req.body);
    if (!product) return res.fail('Không thể cập nhật sản phẩm', 400);
    return res.success('Cập nhật sản phẩm thành công', product);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.fail('SKU bị trùng với sản phẩm khác, vui lòng đổi SKU', 409);
    }
    next(error);
  }
}

export async function deleteProductHandler(req, res, next) {
  try {
    await deleteProduct(Number(req.params.id));
    return res.success('Xoá sản phẩm thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function listAdminReviews(req, res, next) {
  try {
    const [items, stats] = await Promise.all([getAdminReviews(req.query), getAdminReviewStats()]);
    return res.success('Lấy danh sách đánh giá thành công', { items, stats });
  } catch (error) {
    next(error);
  }
}

export async function moderateReview(req, res, next) {
  try {
    const item = await updateReviewModeration(Number(req.params.reviewId), req.body);
    if (!item) return res.fail('Không tìm thấy đánh giá', 404);
    return res.success('Cập nhật đánh giá thành công', item);
  } catch (error) {
    next(error);
  }
}
