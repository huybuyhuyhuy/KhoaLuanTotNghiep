import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createOrder } from '../services/orderService';
import { verifyMomoReturn } from '../services/paymentService';
import { saveCart } from '../utils/cartStorage';

export default function MomoReturnPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const processingRef = useRef(false);
  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('Đang xác thực thanh toán MoMo...');

  useEffect(() => {
    async function completePayment() {
      if (processingRef.current) return;
      processingRef.current = true;
      try {
        const params = Object.fromEntries(new URLSearchParams(location.search).entries());
        const verifyRes = await verifyMomoReturn(params);
        const verifyData = verifyRes?.data || verifyRes;
        const pending = JSON.parse(sessionStorage.getItem('hf_pending_momo_payment') || 'null');

        if (!verifyData?.validSignature) throw new Error('Chữ ký MoMo không hợp lệ');
        if (!verifyData?.paid) throw new Error(verifyData?.message || 'Thanh toán MoMo chưa thành công');
        if (!pending?.payload?.items?.length) throw new Error('Không tìm thấy đơn hàng chờ thanh toán');
        if (pending.orderId && verifyData.orderId && String(pending.orderId) !== String(verifyData.orderId)) {
          throw new Error('Mã giao dịch không khớp với đơn hàng đang thanh toán');
        }

        await createOrder({
          ...pending.payload,
          paymentMethod: 'MOMO',
          paymentConfirmed: true,
          paymentTransactionNo: verifyData.transactionNo,
        });

        sessionStorage.removeItem('hf_pending_momo_payment');
        saveCart([]);
        setStatus('success');
        setMessage('Thanh toán MoMo thành công. Đơn hàng đã được gửi sang admin.');
        setTimeout(() => navigate('/order-success', { replace: true }), 900);
      } catch (error) {
        setStatus('failed');
        setMessage(error?.response?.data?.message || error?.message || 'Không thể hoàn tất thanh toán MoMo');
        processingRef.current = false;
      }
    }

    completePayment();
  }, [location.search, navigate]);

  return (
    <div className="container section">
      <div className="checkout-page">
        <div className="cart-empty" style={{ textAlign: 'center' }}>
          <p className="eyebrow">MoMo Sandbox</p>
          <h1>{status === 'success' ? 'Thanh toán thành công' : status === 'failed' ? 'Thanh toán chưa hoàn tất' : 'Đang xác thực'}</h1>
          <p>{message}</p>
          {status === 'failed' ? (
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '24px' }}>
              <Link className="btn btn--primary" to="/checkout">Quay lại thanh toán</Link>
              <Link className="btn btn--secondary" to="/cart">Xem giỏ hàng</Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
