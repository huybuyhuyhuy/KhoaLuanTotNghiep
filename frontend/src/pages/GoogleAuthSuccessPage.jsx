import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function GoogleAuthSuccessPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const token = params.get('token');
      const userText = params.get('user');
      const user = userText ? JSON.parse(userText) : null;
      if (!token || !user) throw new Error('Google login failed');

      sessionStorage.setItem('hf_token', token);
      sessionStorage.setItem('role', user.role || 'customer');
      sessionStorage.setItem('user', JSON.stringify(user));
      navigate(user.role === 'admin' || user.role === 'staff' ? '/admin' : '/', { replace: true });
    } catch {
      navigate('/login?error=google_login_failed', { replace: true });
    }
  }, [navigate, params]);

  return (
    <div className="auth-page auth-page--compact">
      <div className="auth-card" style={{ maxWidth: 560, padding: 32 }}>
        <p className="eyebrow">Google</p>
        <h2>Đang đăng nhập...</h2>
        <p className="page-subtitle">Hệ thống đang xác nhận tài khoản Google.</p>
      </div>
    </div>
  );
}
