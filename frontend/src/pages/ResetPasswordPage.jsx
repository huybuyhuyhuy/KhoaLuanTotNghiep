import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setLoading(true);
      setMessage('');
      setError('');

      const token = params.get('token');
      if (!token) throw new Error('Thiếu mã đặt lại mật khẩu.');
      if (password.length < 6) throw new Error('Mật khẩu mới tối thiểu 6 ký tự.');
      if (password !== confirmPassword) throw new Error('Mật khẩu xác nhận không khớp.');

      await api.post('/auth/reset-password', { token, password, confirmPassword });
      setMessage('Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể đặt lại mật khẩu. Vui lòng gửi lại link mới.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-page--compact">
      <div className="auth-card" style={{ maxWidth: 560, padding: 32 }}>
        <p className="eyebrow">Tài khoản</p>
        <h2>Đặt lại mật khẩu</h2>
        <p className="page-subtitle">Nhập mật khẩu mới cho tài khoản của bạn.</p>
        <form className="auth-form auth-form--clean" onSubmit={handleSubmit}>
          <label>
            Mật khẩu mới
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="******" minLength={6} required />
          </label>
          <label>
            Xác nhận mật khẩu
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="******" minLength={6} required />
          </label>
          {message ? <div className="form-success">{message}</div> : null}
          {error ? <div className="form-error">{error}</div> : null}
          <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
            {loading ? 'Đang lưu...' : 'Đặt lại mật khẩu'}
          </button>
          <Link to="/forgot-password" className="btn btn--secondary auth-submit">Gửi lại link mới</Link>
          <Link to="/login" className="btn btn--secondary auth-submit">Về đăng nhập</Link>
        </form>
      </div>
    </div>
  );
}
