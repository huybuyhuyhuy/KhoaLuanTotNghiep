import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const didVerify = useRef(false);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('Đang xác thực email...');

  useEffect(() => {
    if (didVerify.current) return;
    didVerify.current = true;

    async function verify() {
      try {
        const token = params.get('token');
        if (!token) throw new Error('Thiếu mã xác thực email.');
        const { data } = await api.get('/auth/verify-email', { params: { token } });
        setStatus('success');
        setMessage(data?.message || 'Xác thực email thành công. Bạn có thể đăng nhập.');
      } catch (err) {
        setStatus('error');
        setMessage(err?.response?.data?.message || err?.message || 'Không thể xác thực email.');
      }
    }

    verify();
  }, [params]);

  return (
    <div className="auth-page auth-page--compact">
      <div className="auth-card" style={{ maxWidth: 560, padding: 32, textAlign: 'center' }}>
        <p className="eyebrow">BenFashion</p>
        <h2>{status === 'success' ? 'Email đã xác thực' : status === 'error' ? 'Xác thực chưa thành công' : 'Đang xử lý'}</h2>
        <p className="page-subtitle">{message}</p>
        <Link className="btn btn--primary auth-submit" to="/login">Về trang đăng nhập</Link>
      </div>
    </div>
  );
}
