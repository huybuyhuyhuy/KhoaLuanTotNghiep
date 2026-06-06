import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getOrderById, getOrderStatusLabel, getOrderStatusTone, updateOrderStatus, ORDER_STATUS_FLOW } from '../services/orderService';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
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

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const data = await getOrderById(id);
      const item = data?.data?.data || data?.data || data?.item || data;
      setOrder(item || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const orderItems = useMemo(() => Array.isArray(order?.items) ? order.items : [], [order]);
  const couponCode = order?.coupon_code || order?.couponCode || '';
  const couponName = order?.coupon_name || order?.couponName || '';
  const couponLabel = couponCode ? `${couponCode}${couponName ? ` - ${couponName}` : ''}` : 'Không dùng coupon';
  const couponDiscountAmount = Number(order?.coupon_discount_amount || order?.couponDiscountAmount || 0);
  const rankDiscountAmount = Number(order?.rank_discount_amount || order?.rankDiscountAmount || 0);
  const subtotalAmount = getOrderSubtotal(order, orderItems);
  const shippingFee = getShippingFee(order, subtotalAmount);
  const totalAmount = Number(order?.total_amount || order?.totalAmount || Math.max(0, subtotalAmount - rankDiscountAmount - couponDiscountAmount) + shippingFee);
  const currentStatus = order?.status === 'Waiting' ? 'Pending' : order?.status;
  const currentIndex = ORDER_STATUS_FLOW.indexOf(currentStatus);

  const setStatus = async (status) => {
    try {
      setError('');
      setMessage('');
      await updateOrderStatus(id, { status });
      setOrder((prev) => (prev ? { ...prev, status } : prev));
      setMessage('Đã cập nhật trạng thái đơn hàng');
      window.dispatchEvent(new Event('hf-orders-updated'));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể cập nhật trạng thái');
    }
  };

  if (loading) return <div className="admin-page"><div className="empty-state">Đang tải đơn hàng...</div></div>;
  if (error && !order) return <div className="admin-page"><div className="empty-state">{error}</div></div>;
  if (!order) return <div className="admin-page"><div className="empty-state">Không tìm thấy đơn hàng</div></div>;

  return (
    <div className="admin-page" style={{ paddingBottom: '32px' }}>
      <div className="page-header" style={{ marginBottom: '18px' }}>
        <p className="eyebrow">Quản lý đơn hàng</p>
        <h1>Chi tiết đơn hàng</h1>
        <p className="page-subtitle">Theo dõi tiến trình xử lý đơn như một cửa hàng thật.</p>
        {message ? <div className="form-success" style={{ marginTop: '12px' }}>{message}</div> : null}
        {error ? <div className="form-error" style={{ marginTop: '12px' }}>{error}</div> : null}
      </div>

      <div className="admin-card" style={{ display: 'grid', gap: '22px', borderRadius: '28px', padding: '24px', background: 'linear-gradient(180deg, rgba(8,26,18,.92), rgba(10,30,22,.82))', border: '1px solid rgba(255,255,255,.08)', boxShadow: '0 30px 80px rgba(0,0,0,.28)' }}>
        <section style={{ display: 'grid', gridTemplateColumns: '1.1fr .9fr', gap: '18px' }}>
          <div style={{ padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div>
                <p style={{ margin: 0, fontSize: '12px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Thông tin đơn</p>
                <h2 style={{ margin: '8px 0 0', fontSize: '28px', lineHeight: 1.2 }}>{order.order_code}</h2>
                <div style={{ marginTop: '10px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`status-pill status-pill--${getOrderStatusTone(order.status)}`}>{getOrderStatusLabel(order.status)}</span>
                  <span style={{ fontSize: '14px', color: 'rgba(255,255,255,.72)' }}>#{order.id}</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ margin: 0, fontSize: '12px', letterSpacing: '.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Tổng tiền</p>
                <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '6px', color: '#f8f6d5' }}>{formatPrice(totalAmount)}đ</div>
                <p style={{ margin: '6px 0 0', color: 'rgba(255,255,255,.68)' }}>Thanh toán: {order.payment_status || order.paymentStatus || 'Unpaid'}</p>
              </div>
            </div>
          </div>

          <div style={{ padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.08)' }}>
            <p style={{ margin: 0, fontSize: '12px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Khách hàng</p>
            <div style={{ marginTop: '12px', display: 'grid', gap: '10px' }}>
              <div><strong>Khách:</strong> {order.customer_name || order.full_name || `#${order.id_customer}`}</div>
              <div><strong>Email:</strong> {order.customer_email || order.email || '—'}</div>
              <div><strong>SĐT:</strong> {order.phone || '—'}</div>
              <div><strong>Ngày tạo:</strong> {formatDate(order.created_at || order.createdAt)}</div>
              <div><strong>Coupon:</strong> {couponLabel}</div>
              <div><strong>Giảm coupon:</strong> {formatPrice(couponDiscountAmount)}đ</div>
            </div>
          </div>
        </section>

        <section style={{ display: 'grid', gap: '12px', padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
              <p style={{ margin: 0, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '.16em', color: 'rgba(255,255,255,.55)' }}>Địa chỉ giao hàng</p>
              <p style={{ margin: '10px 0 0', lineHeight: 1.7 }}>{order.shipping_address || '—'}</p>
            </div>
            <div style={{ padding: '16px', borderRadius: '18px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
              <p style={{ margin: 0, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '.16em', color: 'rgba(255,255,255,.55)' }}>Ghi chú khách</p>
              <p style={{ margin: '10px 0 0', lineHeight: 1.7 }}>{order.note || 'Không có ghi chú'}</p>
            </div>
          </div>
        </section>

        <section style={{ padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <p style={{ margin: 0, fontSize: '12px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Quy trình xử lý</p>
              <h3 style={{ margin: '8px 0 0' }}>Cập nhật trạng thái</h3>
            </div>
            <div style={{ color: 'rgba(255,255,255,.68)' }}><strong>Bước hiện tại:</strong> {currentIndex >= 0 ? `${currentIndex + 1}/${ORDER_STATUS_FLOW.length}` : '—'}</div>
          </div>
          <div style={{ marginTop: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {[
              { id: 'Pending', label: 'Chờ duyệt' },
              { id: 'Confirmed', label: 'Đã xác nhận' },
              { id: 'Shipping', label: 'Đang giao' },
              { id: 'Completed', label: 'Hoàn tất' },
              { id: 'Cancelled', label: 'Huỷ đơn' },
            ].map((stage) => {
              const isActive = currentStatus === stage.id;
              const isDone = ORDER_STATUS_FLOW.indexOf(currentStatus) > ORDER_STATUS_FLOW.indexOf(stage.id) && stage.id !== 'Cancelled';
              const btnClass = isActive ? 'btn btn--primary' : isDone ? 'btn btn--secondary' : 'btn btn--secondary';
              const disabled = stage.id === 'Cancelled'
                ? !['Pending', 'Waiting', 'Confirmed'].includes(order.status)
                : stage.id === 'Pending'
                  ? true
                  : stage.id === 'Confirmed'
                    ? order.status !== 'Pending' && order.status !== 'Waiting'
                    : stage.id === 'Shipping'
                      ? order.status !== 'Confirmed'
                      : stage.id === 'Completed'
                        ? order.status !== 'Shipping'
                        : false;
              return (
                <button key={stage.id} type="button" className={btnClass} onClick={() => setStatus(stage.id)} disabled={disabled} style={isActive ? { boxShadow: '0 0 0 2px rgba(255,255,255,.18) inset' } : undefined}>
                  {stage.label}
                </button>
              );
            })}
          </div>
        </section>

        <section style={{ padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <p style={{ margin: 0, fontSize: '12px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Danh sách sản phẩm</p>
              <h3 style={{ margin: '8px 0 0' }}>Các sản phẩm trong đơn</h3>
            </div>
            <span className="profile-badge">{orderItems.length} sản phẩm</span>
          </div>
          <div style={{ marginTop: '14px', display: 'grid', gap: '12px' }}>
            {orderItems.length ? orderItems.map((item, index) => (
              <div key={item.id || index} style={{ borderRadius: '20px', padding: '16px 18px', background: 'linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.04))', border: '1px solid rgba(255,255,255,.08)', boxShadow: '0 12px 26px rgba(0,0,0,.14)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '16px' }}>{item.product_name || item.productName || item.name || `Sản phẩm ${index + 1}`}</strong>
                    <div style={{ marginTop: '6px', color: 'rgba(255,255,255,.72)' }}>Số lượng: {item.quantity || 1}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: 'rgba(255,255,255,.72)' }}>{item.size ? `Size ${item.size}` : 'Size mặc định'}</div>
                    <div style={{ marginTop: '6px', color: 'rgba(255,255,255,.72)' }}>Đơn giá: {formatPrice(item.price || 0)}đ</div>
                    <div style={{ marginTop: '6px', fontSize: '16px', fontWeight: 700 }}>Thành tiền: {formatPrice(Number(item.price || 0) * Number(item.quantity || 1))}đ</div>
                  </div>
                </div>
              </div>
            )) : <p>Chưa có chi tiết sản phẩm.</p>}
          </div>
        </section>

        <section style={{ padding: '20px', borderRadius: '24px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}>
          <h3 style={{ margin: 0 }}>Tổng tiền thanh toán</h3>
          <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}><span>Tạm tính sản phẩm</span><strong>{formatPrice(subtotalAmount)}đ</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}><span>Giảm hạng thành viên</span><strong>-{formatPrice(rankDiscountAmount)}đ</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}><span>Giảm coupon</span><strong>-{formatPrice(couponDiscountAmount)}đ</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}><span>Phí vận chuyển</span><strong>{formatPrice(shippingFee)}đ</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,.10)' }}><span style={{ fontWeight: 800 }}>Cần thanh toán</span><strong style={{ fontSize: '22px', color: '#f8f6d5' }}>{formatPrice(totalAmount)}đ</strong></div>
          </div>
        </section>
      </div>
    </div>
  );
}
