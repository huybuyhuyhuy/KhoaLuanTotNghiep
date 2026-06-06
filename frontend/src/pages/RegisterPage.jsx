import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verifyUrl, setVerifyUrl] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      setError('');
      setSuccess('');
      setVerifyUrl('');

      if (password.length < 6) {
        setError('Mật khẩu phải có ít nhất 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }

      const { data } = await api.post('/auth/register', {
        fullName,
        email,
        password,
        confirmPassword,
      });

      setSuccess(data?.message || 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.');
      setVerifyUrl(data?.data?.devVerifyUrl || '');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể đăng ký tài khoản');
    } finally {
      setLoading(false);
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
            <Link to="/login">Đăng nhập</Link>
            <Link to="/register" className="active">Đăng ký</Link>
          </div>

          <h2>Đăng ký</h2>
          <p className="page-subtitle">
            Tạo tài khoản bằng email. Sau khi đăng ký, bạn cần xác thực email trước khi đăng nhập.
          </p>

          <form className="auth-form auth-form--clean" onSubmit={handleSubmit}>
            <label>
              Họ và tên
              <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Nguyễn Văn A" required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@gmail.com" required />
            </label>
            <label>
              Mật khẩu
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="******" required minLength={6} />
              <small className="text-white/55">Mật khẩu phải có ít nhất 6 ký tự.</small>
            </label>
            <label>
              Xác nhận mật khẩu
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="******" required minLength={6} />
            </label>

            {error ? <div className="form-error">{error}</div> : null}
            {success ? <div className="form-success">{success}</div> : null}
            {verifyUrl ? (
              <div className="form-success" style={{ display: 'grid', gap: 10 }}>
                <strong>Chế độ demo: email xác thực đã được tạo.</strong>
                <span>Bấm nút bên dưới để mở trang xác thực như khi khách hàng bấm trong email.</span>
                <a className="btn btn--secondary auth-submit" href={verifyUrl}>Mở trang xác thực tài khoản</a>
              </div>
            ) : null}

            <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
              {loading ? 'Đang đăng ký...' : 'Đăng ký'}
            </button>
            <Link to="/login" className="btn btn--secondary auth-submit">Về đăng nhập</Link>
          </form>
        </div>
      </div>
    </div>
  );
}
