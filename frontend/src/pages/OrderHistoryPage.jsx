import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cancelOrder, getMyOrders, getOrderStatusLabel, getPaymentStatusLabel, getOrderStatusTone } from '../services/orderService';
import { getProductReviewEligibility } from '../services/productService';
import { formatVietnamDateTime } from '../utils/dateUtils';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  return formatVietnamDateTime(value);
}

function getItems(data) {
  const raw = data?.data?.items || data?.data || data?.items || data || [];
  return Array.isArray(raw) ? raw : [];
}

function getOrderTotalItems(order) {
  const explicit = Number(order?.item_count || order?.items_count || 0);
  if (explicit > 0) return explicit;
  return Array.isArray(order?.items) ? order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0;
}

function getOrderPreviewItems(order) {
  return Array.isArray(order?.items) ? order.items.slice(0, 2) : [];
}

function getOrderPreviewCount(order) {
  const total = getOrderTotalItems(order);
  const preview = getOrderPreviewItems(order).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  return Math.max(0, total - preview);
}

function getThumb(item) {
  return item?.product_image || item?.image || item?.thumbnail || item?.productImage || '';
}

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    const syncOrders = () => {
      if (active) load();
    };

    async function load() {
      try {
        setLoading(true);
        const data = await getMyOrders();
        if (active) setOrders(getItems(data));
      } catch (err) {
        if (active) {
          setOrders([]);
          setError(err?.response?.data?.message || 'Không thể tải đơn hàng');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    window.addEventListener('hf-orders-updated', syncOrders);
    load();
    return () => {
      active = false;
      window.removeEventListener('hf-orders-updated', syncOrders);
    };
  }, []);

  const summary = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => String(o.status) === 'Pending' || String(o.status) === 'Waiting').length,
    confirmed: orders.filter((o) => String(o.status) === 'Confirmed').length,
    completed: orders.filter((o) => String(o.status) === 'Completed').length,
    cancelled: orders.filter((o) => String(o.status) === 'Cancelled').length,
  }), [orders]);

  const handleAskCancel = (order) => {
    setActionError('');
    setSelectedOrder(order);
    setConfirmOpen(true);
  };

  const handleCancel = async () => {
    if (!selectedOrder) return;
    try {
      await cancelOrder(selectedOrder.id);
      setOrders((prev) => prev.map((order) => (order.id === selectedOrder.id ? { ...order, status: 'Cancelled' } : order)));
      window.dispatchEvent(new Event('hf-orders-updated'));
      setConfirmOpen(false);
      setSelectedOrder(null);
      setActionError('');
    } catch (err) {
      setActionError(err?.response?.data?.message || 'Đơn hàng không thể hủy.');
    }
  };

  return (
    <div className="container section">
      <div className="page-header">
        <p className="eyebrow">BenFashion</p>
        <h1>Đơn mua của tôi</h1>
      </div>

      {loading ? <div className="empty-state">Đang tải đơn hàng...</div> : error && !orders.length ? <div className="empty-state">{error}</div> : orders.length ? (
        <motion.div className="grid gap-5" style={{ display: 'grid' }} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}>
          {orders.map((order) => {
            const totalItems = getOrderTotalItems(order);
            const isPending = String(order.status) === 'Pending' || String(order.status) === 'Waiting';
            const previewItems = getOrderPreviewItems(order);
            const extraCount = getOrderPreviewCount(order);

            return (
              <motion.article
                key={order.id}
                className="order-history-card"
                variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
                whileHover={{ y: -4, scale: 1.01 }}
                transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                style={{
                  borderRadius: '24px',
                  background: 'linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.04))',
                  border: '1px solid rgba(255,255,255,0.10)',
                  boxShadow: '0 20px 45px rgba(0,0,0,0.18)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '20px 20px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '18px' }}>{order.order_code || `Đơn #${order.id}`}</h3>
                        <span className={`status-pill status-pill--${getOrderStatusTone(order.status)}`}>{getOrderStatusLabel(order.status)}</span>
                      </div>
                      <p style={{ margin: '8px 0 0', fontSize: '13px', opacity: 0.82 }}>{formatDate(order.created_at || order.createdAt)}</p>
                      <p style={{ margin: '6px 0 0', fontSize: '13px', opacity: 0.78 }}>{order.customer_name ? `Người nhận: ${order.customer_name}` : 'Người nhận: —'}</p>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', opacity: 0.75 }}>{order.shipping_address ? `Địa chỉ: ${order.shipping_address}` : 'Địa chỉ: —'}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ margin: 0, fontSize: '12px', opacity: 0.7 }}>Thanh toán</p>
                      <strong style={{ fontSize: '14px' }}>{getPaymentStatusLabel(order.payment_status)}</strong>
                      <div style={{ marginTop: '10px' }}>
                        <p style={{ margin: 0, fontSize: '12px', opacity: 0.7 }}>Tổng tiền</p>
                        <strong style={{ fontSize: '18px' }}>{formatPrice(order.total_amount || order.total || 0)}đ</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ padding: '18px 20px', display: 'grid', gap: '10px' }}>
                  {previewItems.map((item, index) => (
                    <div key={item.id || index} style={{ display: 'grid', gridTemplateColumns: '62px minmax(0, 1fr) auto', gap: '14px', alignItems: 'center', padding: '12px', borderRadius: '18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ width: '62px', height: '62px', borderRadius: '16px', overflow: 'hidden', flexShrink: 0, background: 'rgba(255,255,255,0.06)' }}>
                        {getThumb(item) ? (
                          <img src={getThumb(item)} alt={item.product_name || item.productName || item.name || 'Sản phẩm'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: '12px', opacity: 0.65 }}>No image</div>
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.product_name || item.productName || item.name || `Sản phẩm ${index + 1}`}
                        </strong>
                        <p style={{ margin: '4px 0 0', fontSize: '13px', opacity: 0.72 }}>
                          {item.size ? `Size ${item.size}` : 'Size mặc định'}{item.color ? ` • ${item.color}` : ''}
                        </p>
                      </div>
                      <strong style={{ fontSize: '14px', whiteSpace: 'nowrap', minWidth: '52px', textAlign: 'right' }}>x{item.quantity || 1}</strong>
                    </div>
                  ))}

                  {extraCount > 1 ? (
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'rgba(255,255,255,0.78)', paddingLeft: '4px' }}>
                      +{extraCount} sản phẩm khác
                    </div>
                  ) : null}
                </div>

                <div style={{ padding: '0 20px 20px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', padding: '16px', borderRadius: '22px', background: 'linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))', border: '1px solid rgba(255,255,255,0.09)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
                    <div style={{ padding: '14px 16px', borderRadius: '18px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <p style={{ margin: 0, fontSize: '12px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.68)' }}>Trạng thái</p>
                      <strong style={{ display: 'block', marginTop: '6px', fontSize: '14px' }}>{getOrderStatusLabel(order.status)}</strong>
                    </div>
                    <div style={{ padding: '14px 16px', borderRadius: '18px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <p style={{ margin: 0, fontSize: '12px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.68)' }}>Thanh toán</p>
                      <strong style={{ display: 'block', marginTop: '6px', fontSize: '14px' }}>{getPaymentStatusLabel(order.payment_status)}</strong>
                    </div>
                  </div>

                  <div className="order-mini-card__bottom" style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', alignItems: 'center' }}>
                    <div style={{ display: 'grid', gap: '4px' }}>
                      <span style={{ color: 'rgba(255,255,255,0.72)' }}>
                        {isPending ? 'Đang chờ duyệt và có thể hủy đơn' : ''}
                      </span>
                      <span style={{ color: 'rgba(255,255,255,0.78)', fontWeight: 700 }}>
                        Số lượng: {totalItems} sản phẩm
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <Link to={`/orders/${order.id}`} className="btn btn--primary" style={{ padding: '10px 16px' }}>Xem chi tiết</Link>
                      {String(order.status) === 'Completed' ? (
                        <Link to={`/orders/${order.id}`} className="btn btn--secondary" style={{ padding: '10px 16px' }}>Đánh giá ngay</Link>
                      ) : null}
                      {isPending ? (
                        <button type="button" className="btn btn--secondary" style={{ padding: '10px 16px', borderColor: 'rgba(239,68,68,0.35)', color: '#ef4444' }} onClick={() => handleAskCancel(order)}>
                          Hủy đơn hàng
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      ) : <div className="empty-state">Chưa có đơn hàng</div>}

      {confirmOpen ? (
        <div className="modal-overlay" onClick={() => setConfirmOpen(false)}>
          <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()}>
            <div className="modal-card__head"><h3>Xác nhận hủy đơn</h3></div>
            <div className="modal-card__body">
              <p>Bạn có chắc chắn muốn hủy đơn hàng này không?</p>
              {selectedOrder ? <p style={{ marginTop: '8px', opacity: 0.8 }}>{selectedOrder.order_code || `Đơn #${selectedOrder.id}`}</p> : null}
              {actionError ? <div className="form-error" style={{ marginTop: '12px' }}>{actionError}</div> : null}
            </div>
            <div className="modal-card__actions">
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmOpen(false)}>Không</button>
              <button type="button" className="btn btn--danger" onClick={handleCancel}>Có, hủy đơn</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
