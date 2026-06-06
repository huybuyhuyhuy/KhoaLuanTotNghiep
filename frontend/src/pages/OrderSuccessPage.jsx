import { Link, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

export default function OrderSuccessPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/orders', { replace: true });
    }, 5000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="container section">
      <div className="checkout-page">
        <div className="cart-empty" style={{ textAlign: 'center' }}>
          <p className="eyebrow">Thanh toán thành công</p>
          <h1>Đơn hàng đã được tạo</h1>
          <p>Cảm ơn bạn đã mua sắm tại BenFashion. Đơn hàng của bạn đã được gửi sang admin để duyệt.</p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '24px' }}>
            <Link className="btn btn--primary" to="/orders">Xem đơn hàng</Link>
            <Link className="btn btn--secondary" to="/products">Tiếp tục mua sắm</Link>
          </div>
          <p style={{ marginTop: '16px', color: 'rgba(255,255,255,.65)' }}>Nếu không tự chuyển trang, bạn sẽ được đưa về lịch sử đơn hàng sau 5 giây.</p>
        </div>
      </div>
    </div>
  );
}
