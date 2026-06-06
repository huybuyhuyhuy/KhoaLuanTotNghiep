import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resetUrl, setResetUrl] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      setMessage('');
      setError('');
      setResetUrl('');

      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data?.message || 'Nếu email tồn tại, hệ thống sẽ gửi link đặt lại mật khẩu.');
      setResetUrl(data?.data?.devResetUrl || '');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi yêu cầu đặt lại mật khẩu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-page--compact">
      <div className="auth-card" style={{ maxWidth: 560, padding: 32 }}>
        <p className="eyebrow">Tài khoản</p>
        <h2>Quên mật khẩu</h2>
        <p className="page-subtitle">Nhập email đã đăng ký để nhận link đặt lại mật khẩu.</p>
        <form className="auth-form auth-form--clean" onSubmit={handleSubmit}>
          <label>
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@benfashion.com" required />
          </label>
          {message ? <div className="form-success">{message}</div> : null}
          {resetUrl ? (
            <div className="form-success" style={{ display: 'grid', gap: 10 }}>
              <strong>Chế độ demo: link đặt lại mật khẩu đã được tạo.</strong>
              <a className="btn btn--secondary auth-submit" href={resetUrl}>Mở trang đặt lại mật khẩu</a>
            </div>
          ) : null}
          {error ? <div className="form-error">{error}</div> : null}
          <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
            {loading ? 'Đang gửi...' : 'Gửi link đặt lại mật khẩu'}
          </button>
          <Link to="/login" className="btn btn--secondary auth-submit">Về đăng nhập</Link>
        </form>
      </div>
    </div>
  );
}
