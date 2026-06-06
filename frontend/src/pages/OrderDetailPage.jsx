import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cancelOrder, getOrderById, getOrderStatusLabel, getPaymentStatusLabel, getOrderStatusTone } from '../services/orderService';
import { getProductReviewEligibility, submitProductReview } from '../services/productService';
import { formatVietnamDateTime } from '../utils/dateUtils';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  return formatVietnamDateTime(value);
}

function getOrderItems(order) {
  const raw = order?.items || order?.order_items || order?.details || [];
  return Array.isArray(raw) ? raw : [];
}

function getThumb(item) {
  return item?.product_image || item?.image || item?.thumbnail || item?.productImage || '';
}

function getOrderSubtotal(order, items) {
  const storedSubtotal = Number(order?.subtotal_amount || order?.subtotalAmount || 0);
  if (storedSubtotal > 0) return storedSubtotal;
  return items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
}

function getShippingFee(order, subtotal) {
  const storedShippingFee = Number(order?.shipping_fee || order?.shippingFee || 0);
  if (storedShippingFee > 0) return storedShippingFee;
  return subtotal >= 500000 ? 0 : 30000;
}

function Step({ active, done, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '14px', background: active ? 'rgba(124,58,237,0.14)' : 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div style={{ width: 10, height: 10, borderRadius: 999, background: done || active ? 'linear-gradient(135deg,#60a5fa,#7c3aed)' : 'rgba(255,255,255,0.18)', boxShadow: done || active ? '0 0 0 5px rgba(124,58,237,0.12)' : 'none' }} />
      <span style={{ fontSize: '13px', fontWeight: done || active ? 700 : 500, opacity: done || active ? 1 : 0.72 }}>{label}</span>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reviewEligibilityMap, setReviewEligibilityMap] = useState({});
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', content: '' });
  const [reviewTarget, setReviewTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const data = await getOrderById(id);
        const item = data?.data?.data || data?.data || data?.item || data;
        if (active) setOrder(item || null);
      } catch (err) {
        if (active) setError(err?.response?.data?.message || 'Không thể tải chi tiết đơn hàng');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id]);

  const orderItems = useMemo(() => getOrderItems(order), [order]);

  useEffect(() => {
    let active = true;
    async function loadEligibility() {
      try {
        if (!order?.id || !Array.isArray(orderItems) || !orderItems.length) return;
        const next = {};
        for (const item of orderItems) {
          const productId = Number(item.productId || item.id_product || item.product_id || item.id || 0);
          if (!productId) continue;
          // eslint-disable-next-line no-await-in-loop
          const data = await getProductReviewEligibility(productId);
          next[String(productId)] = data?.data || data || null;
        }
        if (active) setReviewEligibilityMap(next);
      } catch {
        if (active) setReviewEligibilityMap({});
      }
    }
    if (order && String(order.status) === 'Completed') loadEligibility();
    else setReviewEligibilityMap({});
    return () => { active = false; };
  }, [order, orderItems]);

  const status = String(order?.status || '');
  const isPending = status === 'Pending' || status === 'Waiting';
  const totalItems = useMemo(() => orderItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0), [orderItems]);
  const couponCode = order?.coupon_code || order?.couponCode || '';
  const couponName = order?.coupon_name || order?.couponName || '';
  const couponLabel = couponCode ? `${couponCode}${couponName ? ` - ${couponName}` : ''}` : 'Không dùng coupon';
  const couponDiscountAmount = Number(order?.coupon_discount_amount || order?.couponDiscountAmount || 0);
  const rankDiscountAmount = Number(order?.rank_discount_amount || order?.rankDiscountAmount || 0);
  const subtotalAmount = getOrderSubtotal(order, orderItems);
  const shippingFee = getShippingFee(order, subtotalAmount);
  const totalAmount = Number(order?.total_amount || order?.totalAmount || Math.max(0, subtotalAmount - rankDiscountAmount - couponDiscountAmount) + shippingFee);

  const handleCancel = async () => {
    try {
      setError('');
      setMessage('');
      await cancelOrder(id);
      setMessage('Hủy đơn hàng thành công.');
      setConfirmCancel(false);
      setOrder((prev) => (prev ? { ...prev, status: 'Cancelled' } : prev));
      window.dispatchEvent(new Event('hf-orders-updated'));
    } catch (err) {
      setError(err?.response?.data?.message || 'Đơn hàng không thể hủy.');
    }
  };

  const openReviewForm = (item) => {
    const productId = Number(item.productId || item.id_product || item.product_id || item.id || 0);
    if (!productId) return;
    const eligibility = reviewEligibilityMap[String(productId)] || null;
    setReviewTarget({
      productId,
      productName: item.product_name || item.productName || item.name || `Sản phẩm ${productId}`,
      orderId: order.id,
      existingReviewId: eligibility?.reviewId || null,
    });
    setReviewForm({ rating: 5, title: '', content: '' });
    setReviewError('');
    setReviewMessage('');
    setReviewFormOpen(true);
  };

  const closeReviewForm = () => {
    setReviewFormOpen(false);
    setReviewTarget(null);
    setReviewError('');
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget?.productId) return;
    try {
      setReviewSaving(true);
      setReviewError('');
      await submitProductReview(reviewTarget.productId, {
        orderId: reviewTarget.orderId,
        rating: Number(reviewForm.rating || 5),
        title: reviewForm.title.trim(),
        content: reviewForm.content.trim(),
      });
      setReviewMessage('Đánh giá đã được gửi thành công.');
      setReviewFormOpen(false);
      setReviewEligibilityMap((prev) => ({
        ...prev,
        [String(reviewTarget.productId)]: { ...(prev[String(reviewTarget.productId)] || {}), canReview: false, canEdit: false, reviewId: prev[String(reviewTarget.productId)]?.reviewId || true },
      }));
    } catch (err) {
      setReviewError(err?.response?.data?.message || err?.message || 'Không thể gửi đánh giá.');
    } finally {
      setReviewSaving(false);
    }
  };

  if (loading) return <div className="container section"><div className="empty-state">Đang tải đơn hàng...</div></div>;
  if (error && !order) return <div className="container section"><div className="empty-state">{error}</div></div>;
  if (!order) return <div className="container section"><div className="empty-state">Không tìm thấy đơn hàng</div></div>;

  const steps = ['Pending', 'Confirmed', 'Shipping', 'Completed'];
  const activeIndex = steps.indexOf(status);

  return (
    <div className="container section">
      <div className="page-header" style={{ marginBottom: '18px' }}>
        <p className="eyebrow">BenFashion</p>
        <h1>Chi tiết đơn hàng</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        style={{
          display: 'grid',
          gap: '18px',
          padding: '22px',
          borderRadius: '28px',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.04))',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '14px' }}>
          <section style={{ padding: '16px 18px', borderRadius: '20px', background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'start' }}>
              <div>
                <p style={{ margin: 0, fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Mã đơn</p>
                <h2 style={{ margin: '6px 0 0', fontSize: '26px', lineHeight: 1.1 }}>{order.order_code || order.id}</h2>
                <p style={{ margin: '8px 0 0', color: 'rgba(255,255,255,0.74)', fontSize: '13px' }}>{formatDate(order.created_at || order.createdAt)}</p>
              </div>
              <span className={`status-pill status-pill--${getOrderStatusTone(order.status)}`}>{getOrderStatusLabel(order.status)}</span>
            </div>
          </section>

          <section style={{ padding: '22px', borderRadius: '24px', background: 'linear-gradient(180deg, rgba(255,255,255,0.09), rgba(255,255,255,0.05))', border: '1px solid rgba(255,255,255,0.10)', boxShadow: '0 16px 40px rgba(0,0,0,0.16)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'end' }}>
              <div>
                <p style={{ margin: 0, fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Sản phẩm trong đơn</p>
                <h3 style={{ margin: '6px 0 0', fontSize: '22px' }}>Danh sách sản phẩm</h3>
              </div>
              <strong style={{ fontSize: '13px', color: 'rgba(255,255,255,0.72)' }}>{orderItems.length} dòng sản phẩm</strong>
            </div>

            <div style={{ marginTop: '18px', display: 'grid', gap: '14px' }}>
              {orderItems.length ? orderItems.map((item, index) => {
                const productId = Number(item.productId || item.id_product || item.product_id || item.id || 0);
                const eligibility = reviewEligibilityMap[String(productId)] || null;
                const canReview = status === 'Completed' && eligibility?.canReview;
                const alreadyReviewed = status === 'Completed' && !eligibility?.canReview && (eligibility?.reviewId || eligibility?.canEdit === false);
                return (
                <div key={item.id || index} style={{ display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr) auto', gap: '16px', alignItems: 'center', padding: '16px', borderRadius: '22px', background: 'rgba(255,255,255,0.055)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ width: '112px', height: '112px', borderRadius: '18px', overflow: 'hidden', background: 'rgba(255,255,255,0.08)' }}>
                    {getThumb(item) ? <img src={getThumb(item)} alt={item.product_name || item.productName || item.name || 'Sản phẩm'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '18px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.product_name || item.productName || item.name || `Sản phẩm ${index + 1}`}
                    </strong>
                    <p style={{ margin: '8px 0 0', fontSize: '13px', opacity: 0.74 }}>Size: {item.size || '—'}{item.color ? ` • ${item.color}` : ''}</p>
                    <p style={{ margin: '6px 0 0', fontSize: '13px', opacity: 0.74 }}>Số lượng: x{item.quantity || 1}</p>
                    {status === 'Completed' ? (
                      <div style={{ marginTop: '10px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {canReview ? <span style={{ fontSize: '12px', color: '#86efac' }}>Bạn có thể đánh giá</span> : null}
                        {alreadyReviewed ? <span style={{ fontSize: '12px', color: '#fcd34d' }}>Đã đánh giá</span> : null}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ textAlign: 'right', minWidth: '130px' }}>
                    <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Giá</p>
                    <strong style={{ display: 'block', marginTop: '6px', fontSize: '18px' }}>{formatPrice((item.price || 0) * (item.quantity || 1))}đ</strong>
                    {status === 'Completed' ? (
                      <button type="button" className="btn btn--secondary" style={{ marginTop: '10px', padding: '9px 14px' }} disabled={!canReview} onClick={() => openReviewForm(item)}>
                        {alreadyReviewed ? 'Đã đánh giá' : 'Đánh giá'}
                      </button>
                    ) : null}
                  </div>
                </div>
                );
              }) : <p style={{ margin: 0, color: 'rgba(255,255,255,0.72)' }}>Chưa có chi tiết sản phẩm.</p>}
            </div>
          </section>

          <aside style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Người nhận</p>
              <strong style={{ display: 'block', marginTop: '6px', fontSize: '14px' }}>{order.customer_name || '—'}</strong>
            </div>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Thanh toán</p>
              <strong style={{ display: 'block', marginTop: '6px', fontSize: '14px' }}>{getPaymentStatusLabel(order.payment_status)}</strong>
            </div>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Coupon</p>
              <strong style={{ display: 'block', marginTop: '6px', fontSize: '14px' }}>{couponLabel}</strong>
            </div>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p style={{ margin: 0, fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.62)' }}>Giảm coupon</p>
              <strong style={{ display: 'block', marginTop: '6px', fontSize: '16px' }}>{formatPrice(couponDiscountAmount)}đ</strong>
            </div>
          </aside>

          <section style={{ padding: '18px 20px', borderRadius: '22px', background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>Tổng tiền thanh toán</h3>
            <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.72)' }}>Tạm tính sản phẩm</span>
                <strong>{formatPrice(subtotalAmount)}đ</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.72)' }}>Giảm hạng thành viên</span>
                <strong>-{formatPrice(rankDiscountAmount)}đ</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.72)' }}>Giảm coupon</span>
                <strong>-{formatPrice(couponDiscountAmount)}đ</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.72)' }}>Phí vận chuyển</span>
                <strong>{formatPrice(shippingFee)}đ</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.10)' }}>
                <span style={{ fontWeight: 800 }}>Cần thanh toán</span>
                <strong style={{ fontSize: '22px', color: '#f8f6d5' }}>{formatPrice(totalAmount)}đ</strong>
              </div>
            </div>
          </section>

          <section style={{ padding: '14px 16px', borderRadius: '20px', background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <h3 style={{ margin: 0, fontSize: '15px' }}>Tiến trình đơn hàng</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px', marginTop: '12px' }}>
              <Step label="Chờ duyệt" done={activeIndex > 0} active={status === 'Pending' || status === 'Waiting'} />
              <Step label="Đã xác nhận" done={activeIndex > 1} active={status === 'Confirmed'} />
              <Step label="Đang giao" done={activeIndex > 2} active={status === 'Shipping'} />
              <Step label="Hoàn tất" done={status === 'Completed'} active={status === 'Completed'} />
            </div>
          </section>
        </div>

        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}

        {isPending ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn--danger" onClick={() => setConfirmCancel(true)}>Hủy đơn hàng</button>
          </div>
        ) : null}

        {confirmCancel ? (
          <div className="modal-overlay" onClick={() => setConfirmCancel(false)}>
            <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()}>
              <div className="modal-card__head"><h3>Xác nhận hủy đơn</h3></div>
              <div className="modal-card__body"><p>Bạn có chắc chắn muốn hủy đơn hàng này không?</p></div>
              <div className="modal-card__actions">
                <button type="button" className="btn btn--secondary" onClick={() => setConfirmCancel(false)}>Không</button>
                <button type="button" className="btn btn--danger" onClick={handleCancel}>Có, hủy đơn</button>
              </div>
            </div>
          </div>
        ) : null}

        {reviewFormOpen ? (
          <div className="modal-overlay" onClick={closeReviewForm}>
            <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()} style={{ width: 'min(540px, 96vw)' }}>
              <div className="modal-card__head">
                <h3>Đánh giá sản phẩm</h3>
              </div>
              <form className="modal-card__body" onSubmit={submitReview} style={{ display: 'grid', gap: '16px' }}>
                <div style={{ padding: '14px 16px', borderRadius: '16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <p style={{ margin: 0, color: 'rgba(255,255,255,0.68)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em' }}>Sản phẩm</p>
                  <strong style={{ display: 'block', marginTop: '6px' }}>{reviewTarget?.productName || '—'}</strong>
                </div>

                <div style={{ padding: '14px 16px', borderRadius: '16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <p style={{ margin: 0, color: 'rgba(255,255,255,0.68)', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em' }}>Số sao</p>
                  <div className="product-review-rating-picker" style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                    {[5, 4, 3, 2, 1].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={Number(reviewForm.rating) === star ? 'is-active' : ''}
                        onClick={() => setReviewForm((prev) => ({ ...prev, rating: star }))}
                        style={{
                          minWidth: '48px',
                          minHeight: '44px',
                          borderRadius: '14px',
                          border: '1px solid rgba(255,255,255,0.10)',
                          background: Number(reviewForm.rating) === star ? 'linear-gradient(135deg, #d8b45d, #86c043)' : 'rgba(255,255,255,0.06)',
                          color: Number(reviewForm.rating) === star ? '#08110b' : '#fff',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {star}★
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gap: '12px' }}>
                  <label style={{ display: 'grid', gap: '8px', color: 'rgba(255,255,255,0.82)', fontSize: '13px' }}>
                    Tiêu đề bình luận
                    <input
                      value={reviewForm.title}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Ví dụ: Sản phẩm đẹp, chất vải tốt"
                      maxLength={200}
                      style={{ minHeight: '46px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.10)', background: 'rgba(255,255,255,0.06)', color: '#fff', padding: '10px 12px' }}
                    />
                  </label>

                  <label style={{ display: 'grid', gap: '8px', color: 'rgba(255,255,255,0.82)', fontSize: '13px' }}>
                    Nội dung bình luận
                    <textarea
                      value={reviewForm.content}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, content: e.target.value }))}
                      placeholder="Chia sẻ cảm nhận của bạn về chất lượng, form dáng, size, giao hàng..."
                      rows={4}
                      required
                      style={{ borderRadius: '14px', border: '1px solid rgba(255,255,255,0.10)', background: 'rgba(255,255,255,0.06)', color: '#fff', padding: '10px 12px', resize: 'vertical' }}
                    />
                  </label>
                </div>

                {reviewError ? <div className="form-error">{reviewError}</div> : null}
                {reviewMessage ? <div className="form-success">{reviewMessage}</div> : null}

                <div className="modal-card__actions">
                  <button type="button" className="btn btn--secondary" onClick={closeReviewForm} disabled={reviewSaving}>Huỷ</button>
                  <button type="submit" className="btn btn--primary" disabled={reviewSaving}>{reviewSaving ? 'Đang gửi...' : 'Gửi đánh giá'}</button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </motion.div>
    </div>
  );
}
