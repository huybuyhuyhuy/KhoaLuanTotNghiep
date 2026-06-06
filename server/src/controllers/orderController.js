import {
  createOrderWithDetails,
  getAllOrders,
  getOrderById,
  getOrdersByUserId,
  getOrderDashboardStats,
  getCustomerRankSnapshot,
  ORDER_STATUS_DB,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_DB,
  updateOrderStatusById,
  restoreOrderStock,
} from '../routes/models/orderModel.js';
import { recalculateCustomerMetrics } from '../models/customerModel.js';
import { validateCoupon } from '../models/couponModel.js';
import { getDbPool } from '../config/database.js';

function mapOrder(order) {
  return {
    ...order,
    statusLabel: ORDER_STATUS_LABEL[order.status] || order.status,
    paymentStatusLabel: order.payment_status ? (order.payment_status === 'Paid' ? 'Đã thanh toán' : 'Chưa thanh toán') : 'Chưa thanh toán',
  };
}

function generateOrderCode() {
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `DH${Date.now()}${randomPart}`;
}

function getShippingFee(subtotalAmount = 0) {
  return Number(subtotalAmount || 0) >= 500000 ? 0 : 30000;
}

function normalizeCouponCode(value) {
  return String(value || '').trim().toUpperCase();
}

export async function getCheckoutSummary(req, res, next) {
  try {
    const rankSnapshot = await getCustomerRankSnapshot(req.user.id);
    return res.success('Lấy thông tin thanh toán thành công', {
      rankName: rankSnapshot.rankName || 'Bronze',
      rankDiscountPercent: Number(rankSnapshot.discountPercent || 0),
      totalSpent: Number(rankSnapshot.totalSpent || 0),
    });
  } catch (error) {
    next(error);
  }
}

export async function checkout(req, res, next) {
  try {
    const { shippingAddress, phone, paymentMethod, note = '', items = [], paymentConfirmed = false, couponCode = '' } = req.body;
    if (!Array.isArray(items) || !items.length) return res.fail('Giỏ hàng không được để trống', 400);
    if (!shippingAddress?.trim()) return res.fail('Địa chỉ không được để trống', 400);
    if (!/^[0-9]{10,11}$/.test(String(phone || '').trim())) return res.fail('Số điện thoại phải gồm 10-11 chữ số', 400);
    if (!['COD', 'BANKING', 'MOMO', 'ZALOPAY', 'VNPAY'].includes(paymentMethod)) return res.fail('Phương thức thanh toán không hợp lệ', 400);

    const orderCode = generateOrderCode();
    const subtotalAmount = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
    const rankSnapshot = await getCustomerRankSnapshot(req.user.id);
    const rankName = rankSnapshot.rankName || 'Bronze';
    const rankDiscountPercent = Number(rankSnapshot.discountPercent || 0);
    const rankDiscountAmount = Math.round(subtotalAmount * rankDiscountPercent / 100);
    const couponBaseAmount = Math.max(0, subtotalAmount - rankDiscountAmount);
    let couponDiscountAmount = 0;
    let coupon = null;
    if (normalizeCouponCode(couponCode)) {
      const couponResult = await validateCoupon({
        couponCode,
        userId: req.user.id,
        orderTotal: couponBaseAmount,
      });
      if (!couponResult.valid) return res.fail(couponResult.message, 400);
      coupon = couponResult.coupon;
      couponDiscountAmount = Number(couponResult.discountAmount || 0);
    }
    const shippingFee = getShippingFee(subtotalAmount);
    const totalAmount = Math.max(0, subtotalAmount - rankDiscountAmount - couponDiscountAmount) + shippingFee;
    const paidByQr = paymentConfirmed && ['BANKING', 'MOMO', 'ZALOPAY', 'VNPAY'].includes(paymentMethod);
    const paymentStatus = paidByQr ? PAYMENT_STATUS_DB.Paid : PAYMENT_STATUS_DB.Unpaid;

    const order = await createOrderWithDetails({
      userId: req.user.id,
      orderCode,
      subtotalAmount,
      rankName,
      rankDiscountPercent,
      rankDiscountAmount,
      totalAmount,
      shippingAddress,
      phone,
      paymentMethod,
      paymentStatus,
      coupon,
      couponDiscountAmount,
      note,
      items,
      createdBy: null,
    });

    return res.success('Đặt hàng thành công', {
      orderStatus: ORDER_STATUS_DB.Pending,
      paymentStatus,
      orderId: order.id,
      orderCode: order.order_code,
      couponDiscountAmount,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrders(req, res, next) {
  try {
    const orders = req.user.role === 'admin' ? await getAllOrders() : await getOrdersByUserId(req.user.id);
    return res.success('Lấy danh sách đơn hàng thành công', orders.map(mapOrder));
  } catch (error) {
    next(error);
  }
}

export async function getOrderDetail(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';
    const order = await getOrderById(Number(req.params.id), isAdmin ? null : req.user.id);
    if (!order) return res.fail('Không tìm thấy đơn hàng', 404);
    return res.success('Lấy chi tiết đơn hàng thành công', mapOrder(order));
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    if (req.user.role !== 'admin') return res.fail('Bạn không có quyền cập nhật đơn hàng', 403);
    const { status } = req.body;
    if (!Object.prototype.hasOwnProperty.call(ORDER_STATUS_DB, status)) {
      return res.fail('Trạng thái đơn hàng không hợp lệ', 400);
    }
    const current = await getOrderById(Number(req.params.id));
    if (!current) return res.fail('Không tìm thấy đơn hàng', 404);

    const currentStatus = current.status === 'Waiting' ? 'Pending' : current.status;
    if (status === ORDER_STATUS_DB.Confirmed && currentStatus !== ORDER_STATUS_DB.Pending) return res.fail('Chỉ được xác nhận đơn ở trạng thái chờ duyệt', 400);
    if (status === ORDER_STATUS_DB.Shipping && currentStatus !== ORDER_STATUS_DB.Confirmed) return res.fail('Chỉ được chuyển sang giao hàng khi đơn đã xác nhận', 400);
    if (status === ORDER_STATUS_DB.Completed && currentStatus !== ORDER_STATUS_DB.Shipping) return res.fail('Chỉ được hoàn thành khi đơn đang giao', 400);
    if (status === ORDER_STATUS_DB.Cancelled && ![ORDER_STATUS_DB.Pending, ORDER_STATUS_DB.Confirmed].includes(currentStatus)) return res.fail('Chỉ được huỷ đơn ở trạng thái chờ duyệt hoặc đã xác nhận', 400);

    if (status === ORDER_STATUS_DB.Cancelled) await restoreOrderStock(Number(req.params.id), null);
    const paymentStatus = status === ORDER_STATUS_DB.Completed ? PAYMENT_STATUS_DB.Paid : null;
    const order = await updateOrderStatusById(Number(req.params.id), status, paymentStatus);
    if (!order) return res.fail('Không thể cập nhật đơn hàng', 400);
    const pool = await getDbPool();
    await recalculateCustomerMetrics(pool, Number(current.id_customer || order.id_customer));
    return res.success('Cập nhật đơn hàng thành công', mapOrder(order));
  } catch (error) {
    next(error);
  }
}

export async function cancelOrder(req, res, next) {
  try {
    const current = await getOrderById(Number(req.params.id), req.user.role === 'admin' ? null : req.user.id);
    if (!current) return res.fail('Không tìm thấy đơn hàng', 404);
    const currentStatus = current.status === 'Waiting' ? 'Pending' : current.status;
    if (![ORDER_STATUS_DB.Pending, ORDER_STATUS_DB.Confirmed].includes(currentStatus)) return res.fail('Chỉ được hủy đơn khi đang chờ duyệt hoặc đã xác nhận', 400);
    await restoreOrderStock(Number(req.params.id), null);
    const order = await updateOrderStatusById(Number(req.params.id), ORDER_STATUS_DB.Cancelled);
    if (!order) return res.fail('Không thể huỷ đơn hàng', 400);
    const pool = await getDbPool();
    await recalculateCustomerMetrics(pool, Number(current.id_customer || order.id_customer));
    return res.success('Hủy đơn hàng thành công', mapOrder(order));
  } catch (error) {
    next(error);
  }
}

export async function getOrderStats(req, res, next) {
  try {
    const stats = await getOrderDashboardStats();
    return res.success('Lấy thống kê đơn hàng thành công', {
      ...stats,
      totalRevenue: Number(stats.totalRevenue || 0),
      totalOrders: Number(stats.totalOrders || 0),
      pendingOrders: Number(stats.pendingOrders || 0),
      confirmedOrders: Number(stats.confirmedOrders || 0),
      shippingOrders: Number(stats.shippingOrders || 0),
      completedOrders: Number(stats.completedOrders || 0),
      cancelledOrders: Number(stats.cancelledOrders || 0),
    });
  } catch (error) {
    next(error);
  }
}
