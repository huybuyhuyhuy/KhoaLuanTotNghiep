import {
  addCouponUsage,
  createCoupon,
  deleteCoupon,
  getCouponById,
  getCouponStats,
  getCoupons,
  updateCoupon,
  validateCoupon,
} from '../models/couponModel.js';

export async function listCoupons(req, res, next) {
  try {
    const items = await getCoupons(req.query || {});
    return res.success('Lấy danh sách coupon thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function getCouponDetail(req, res, next) {
  try {
    const item = await getCouponById(Number(req.params.id));
    if (!item) return res.fail('Không tìm thấy coupon', 404);
    return res.success('Lấy chi tiết coupon thành công', item);
  } catch (error) {
    next(error);
  }
}

export async function createCouponHandler(req, res, next) {
  try {
    const item = await createCoupon(req.body);
    return res.success('Tạo coupon thành công', item, null, 201);
  } catch (error) {
    return res.fail(error?.message || 'Không thể tạo coupon', 400);
  }
}

export async function updateCouponHandler(req, res, next) {
  try {
    const item = await updateCoupon(Number(req.params.id), req.body);
    if (!item) return res.fail('Không tìm thấy coupon', 404);
    return res.success('Cập nhật coupon thành công', item);
  } catch (error) {
    return res.fail(error?.message || 'Không thể cập nhật coupon', 400);
  }
}

export async function deleteCouponHandler(req, res, next) {
  try {
    const item = await deleteCoupon(Number(req.params.id));
    if (!item) return res.fail('Không tìm thấy coupon', 404);
    return res.success('Xoá coupon thành công', item);
  } catch (error) {
    next(error);
  }
}

export async function validateCouponHandler(req, res, next) {
  try {
    const { couponCode, userId, orderTotal } = req.body || {};
    const result = await validateCoupon({ couponCode, userId: userId || req.user?.id, orderTotal });
    if (!result.valid) return res.fail(result.message, 400);
    return res.success('Áp dụng coupon thành công', {
      discountAmount: result.discountAmount,
      finalAmount: result.finalAmount,
      coupon: result.coupon,
    });
  } catch (error) {
    next(error);
  }
}

export async function couponStatsHandler(req, res, next) {
  try {
    const stats = await getCouponStats(req.query || {});
    return res.success('Lấy thống kê coupon thành công', stats);
  } catch (error) {
    next(error);
  }
}

export async function recordCouponUsage(req, res, next) {
  try {
    const { couponId, userId, orderId } = req.body || {};
    await addCouponUsage({ couponId, userId, orderId });
    return res.success('Ghi nhận sử dụng coupon thành công', true);
  } catch (error) {
    next(error);
  }
}
