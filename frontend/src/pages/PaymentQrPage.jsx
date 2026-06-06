import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createOrder } from '../services/orderService';
import { saveCart } from '../utils/cartStorage';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function getPaymentLabel(method) {
  const map = {
    BANKING: 'Chuyển khoản ngân hàng',
    MOMO: 'Ví điện tử MoMo',
    ZALOPAY: 'Ví điện tử ZaloPay',
    VNPAY: 'VNPay QR',
  };
  return map[method] || method || 'Thanh toán QR';
}

export default function PaymentQrPage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('hf_pending_qr_payment');
      const data = raw ? JSON.parse(raw) : null;
      if (!data?.payload?.items?.length) {
        navigate('/checkout', { replace: true });
        return;
      }
      setPending(data);
    } catch {
      navigate('/checkout', { replace: true });
    }
  }, [navigate]);

  const qrCells = useMemo(() => {
    const seed = `${pending?.payload?.paymentMethod || ''}-${pending?.amount || 0}-${pending?.createdAt || ''}`;
    return Array.from({ length: 121 }, (_, index) => {
      const code = seed.charCodeAt(index % Math.max(seed.length, 1)) || 17;
      const row = Math.floor(index / 11);
      const col = index % 11;
      const finder = (row < 3 && col < 3) || (row < 3 && col > 7) || (row > 7 && col < 3);
      return finder || ((code + index * 7) % 5 < 2);
    });
  }, [pending]);

  const confirmPaid = async () => {
    if (!pending?.payload) return;
    try {
      setLoading(true);
      setError('');
      await createOrder({ ...pending.payload, paymentConfirmed: true });
      sessionStorage.removeItem('hf_pending_qr_payment');
      saveCart([]);
      navigate('/order-success', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể xác nhận thanh toán');
    } finally {
      setLoading(false);
    }
  };

  if (!pending) {
    return (
      <div className="container section">
        <div className="empty-state">Đang tải thông tin thanh toán...</div>
      </div>
    );
  }

  const payload = pending.payload;

  return (
    <div className="container section">
      <div className="checkout-page">
        <div className="checkout-page__head">
          <div>
            <p className="eyebrow">Thanh toán điện tử</p>
            <h1>Quét mã để thanh toán</h1>
            <p className="page-subtitle">Đơn hàng chỉ được gửi sang admin sau khi bạn xác nhận thanh toán thành công.</p>
          </div>
        </div>

        <div className="checkout-layout">
          <section className="checkout-card" style={{ display: 'grid', justifyItems: 'center', gap: '18px' }}>
            <div style={{ width: 'min(280px, 76vw)', aspectRatio: '1', padding: '18px', borderRadius: '28px', background: '#fff', boxShadow: '0 24px 80px rgba(0,0,0,.26)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(11, 1fr)', gap: '4px', width: '100%', height: '100%' }}>
                {qrCells.map((active, index) => (
                  <span key={index} style={{ borderRadius: '3px', background: active ? '#0f172a' : '#fff' }} />
                ))}
              </div>
            </div>

            <div style={{ textAlign: 'center', display: 'grid', gap: '8px' }}>
              <strong style={{ fontSize: '22px' }}>{formatPrice(pending.amount)}đ</strong>
              <span style={{ color: 'rgba(255,255,255,.72)' }}>{getPaymentLabel(payload.paymentMethod)}</span>
              <span style={{ color: 'rgba(255,255,255,.55)', fontSize: '13px' }}>Nội dung: HF {pending.createdAt}</span>
            </div>

            {error ? <div className="form-error" style={{ width: '100%' }}>{error}</div> : null}

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn--primary" onClick={confirmPaid} disabled={loading}>
                {loading ? 'Đang xác nhận...' : 'Tôi đã quét mã thành công'}
              </button>
              <Link className="btn btn--secondary" to="/checkout">Quay lại thanh toán</Link>
            </div>
          </section>

          <aside className="checkout-summary">
            <div className="checkout-card">
              <p className="eyebrow">Đơn hàng chờ thanh toán</p>
              <h2>Thông tin sẽ gửi admin</h2>
              <div className="checkout-summary__items">
                {(pending.cart || []).map((item) => (
                  <div key={item.variant_id || item.variantId || `${item.id}-${item.size || ''}-${item.color || ''}`} className="checkout-summary__item">
                    <div>
                      <strong>{item.name}</strong>
                      <p>{[item.size ? `Size ${item.size}` : null, item.color ? `Màu ${item.color}` : null].filter(Boolean).join(' - ') || 'Biến thể'} × {item.quantity}</p>
                    </div>
                    <strong>{formatPrice(Number(item.price || 0) * Number(item.quantity || 1))}đ</strong>
                  </div>
                ))}
              </div>
              <div className="checkout-summary__line"><span>Người nhận</span><strong>{payload.phone}</strong></div>
              <div className="checkout-summary__line"><span>Tạm tính</span><strong>{formatPrice(pending.subtotal)}đ</strong></div>
              <div className="checkout-summary__line"><span>Phí vận chuyển</span><strong>{formatPrice(pending.shippingFee)}đ</strong></div>
              <div className="checkout-summary__total"><span>Cần thanh toán</span><strong>{formatPrice(pending.amount)}đ</strong></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
