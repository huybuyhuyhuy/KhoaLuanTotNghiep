import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showResend, setShowResend] = useState(false);
  const [verifyUrl, setVerifyUrl] = useState('');

  const handleGoogleLogin = () => {
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    window.location.href = `${apiBase}/auth/google`;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      setError('');
      setMessage('');
      setShowResend(false);
      setVerifyUrl('');

      const { data } = await api.post('/auth/login', { email, password });
      const user = data?.data?.user;
      const token = data?.data?.token;
      if (!token || !user) throw new Error('Đăng nhập thất bại');

      sessionStorage.setItem('hf_token', token);
      sessionStorage.setItem('role', user.role || 'customer');
      sessionStorage.setItem('user', JSON.stringify(user));

      navigate(user.role === 'admin' || user.role === 'staff' ? '/admin' : '/', { replace: true });
    } catch (err) {
      const responseMessage = err?.response?.data?.message || 'Không thể đăng nhập';
      setError(responseMessage);
      setShowResend(responseMessage.toLowerCase().includes('xác thực email'));
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    try {
      setResending(true);
      setError('');
      setMessage('');
      setVerifyUrl('');
      const { data } = await api.post('/auth/resend-verification', { email });
      setMessage(data?.message || 'Đã gửi lại email xác thực.');
      setVerifyUrl(data?.data?.devVerifyUrl || '');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi lại email xác thực');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page auth-page--compact">
      <div className="auth-card auth-card--split">
        <div className="auth-brand-pane">
          <img src="/images/premium_photo-1668902827064-9d77c9750674.avif" alt="BenFashion" className="auth-brand-logo" />
          <h1>BenFashion</h1>
          <p>YOUR RIGHT CHOICE</p>
        </div>

        <div className="auth-form-pane">
          <div className="auth-form-tabs">
            <Link to="/login" className="active">Đăng nhập</Link>
            <Link to="/register">Đăng ký</Link>
          </div>

          <h2>Đăng nhập</h2>
          <p className="page-subtitle">Đăng nhập để tiếp tục mua sắm.</p>

          <form className="auth-form auth-form--clean" onSubmit={handleSubmit}>
            <label>
              Email
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@benfashion.com" required />
            </label>

            <label>
              Mật khẩu
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="********" required />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px' }}>
              <Link to="/forgot-password" style={{ color: '#a7f3d0', fontSize: '14px', fontWeight: 700 }}>Quên mật khẩu?</Link>
            </div>

            {error ? <div className="form-error">{error}</div> : null}
            {message ? <div className="form-success">{message}</div> : null}
            {verifyUrl ? (
              <div className="form-success" style={{ display: 'grid', gap: 10 }}>
                <strong>Chế độ demo: email xác thực mới đã được tạo.</strong>
                <a className="btn btn--secondary auth-submit" href={verifyUrl}>Mở trang xác thực tài khoản</a>
              </div>
            ) : null}

            {showResend ? (
              <button className="btn btn--secondary auth-submit" type="button" onClick={resendVerification} disabled={resending || !email}>
                {resending ? 'Đang gửi lại...' : 'Gửi lại email xác thực'}
              </button>
            ) : null}

            <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
            <button className="btn btn--secondary auth-submit" type="button" onClick={handleGoogleLogin}>
              Đăng nhập bằng Google
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
