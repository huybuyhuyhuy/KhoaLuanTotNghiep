import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getLang, setLang, t } from '../../i18n';
import { getMe } from '../../services/authService';

function getSessionUser() {
  try {
    return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

function getCurrentUserKey() {
  try {
    const user = getSessionUser();
    const id = user?.id || user?.id_customer || user?.customer_id;
    return id ? `customer_${id}` : 'guest';
  } catch {
    return 'guest';
  }
}

function getWishlistCount() {
  try {
    const key = getCurrentUserKey();
    return JSON.parse(localStorage.getItem(`hf_wishlist_${key}`) || '[]').length;
  } catch {
    return 0;
  }
}

function getCartCount() {
  try {
    return JSON.parse(localStorage.getItem(`hf_cart_${getCurrentUserKey()}`) || '[]').reduce((sum, item) => sum + Number(item.quantity || 1), 0);
  } catch {
    return 0;
  }
}

function LoginRequiredButton({ children, onClick, className, ariaLabel }) {
  return <button type="button" className={className} aria-label={ariaLabel} onClick={onClick}>{children}</button>;
}

export default function Navbar({ authPage = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const token = sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
  const role = sessionStorage.getItem('role') || localStorage.getItem('role');
  const [user, setUser] = useState(() => getSessionUser());
  const [wishlistCount, setWishlistCount] = useState(() => getWishlistCount());
  const [cartCount, setCartCount] = useState(() => getCartCount());
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authPromptText, setAuthPromptText] = useState('');
  const lang = getLang();
  const isAdmin = token && role === 'admin';
  const isCustomer = token && role === 'customer';
  const showCustomerActions = Boolean(isCustomer);
  const displayName = useMemo(() => user?.fullName || user?.full_name || '', [user]);
  const greetingName = displayName || t('nav_account');

  useEffect(() => {
    let active = true;
    if (!token) return undefined;

    getMe()
      .then((data) => {
        const profile = data?.data || data?.item || data;
        if (!active || !profile) return;
        setUser(profile);
        sessionStorage.setItem('user', JSON.stringify(profile));
      })
      .catch(() => {});

    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const syncWishlist = () => setWishlistCount(getWishlistCount());
    const syncCart = () => setCartCount(getCartCount());
    syncWishlist();
    syncCart();
    window.addEventListener('hf-wishlist-updated', syncWishlist);
    window.addEventListener('hf-wishlist-changed', syncWishlist);
    window.addEventListener('hf-cart-updated', syncCart);
    window.addEventListener('storage', syncCart);
    return () => {
      window.removeEventListener('hf-wishlist-updated', syncWishlist);
      window.removeEventListener('hf-wishlist-changed', syncWishlist);
      window.removeEventListener('hf-cart-updated', syncCart);
      window.removeEventListener('storage', syncCart);
    };
  }, [user]);

  const handleLogout = () => {
    sessionStorage.removeItem('hf_token');
    sessionStorage.removeItem('role');
    sessionStorage.removeItem('user');
    localStorage.removeItem('hf_token');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  const handleChangeLang = (nextLang) => {
    setLang(nextLang);
    window.location.reload();
  };

  const openAuthPrompt = (text) => {
    setAuthPromptText(text);
    setAuthPromptOpen(true);
  };

  const handleProtectedAction = (targetPath) => {
    if (!token || role !== 'customer') {
      openAuthPrompt('Vui lòng đăng nhập để tiếp tục.');
      return;
    }
    navigate(targetPath);
  };

  return (
    <>
      {!authPage ? (
        <div className="site-topbar">
          <div className="container site-topbar__inner">
            <div className="site-topbar__left">
              <span><strong>Điện thoại</strong> 0833103056</span>
              <span><strong>Email</strong> minhhieudzlz369@gmail.com</span>
            </div>
            <div className="site-topbar__right">
              {token ? <span className="site-topbar__hello">{t('nav_hello')}, {greetingName}</span> : null}
              {isAdmin ? <button type="button" className="site-topbar__chip" onClick={() => navigate('/admin')}>Quản lý</button> : null}
              {token ? <button type="button" className="site-topbar__chip" onClick={handleLogout}>{t('nav_logout')}</button> : <Link to="/login" className="site-topbar__login">{t('nav_login')}</Link>}
              <div className="site-topbar__lang">
                <button type="button" className={lang === 'vi' ? 'is-active' : ''} onClick={() => handleChangeLang('vi')}>VI</button>
                <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => handleChangeLang('en')}>EN</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <header className={authPage ? 'site-header' : 'site-header'}>
        <div className="container site-header__inner">
          <Link to="/" className="site-brand">
            <img className="site-brand__logo" src="/images/premium_photo-1668902827064-9d77c9750674.avif" alt="BenFashion logo" />
            <div className="site-brand__text">
              <span>BenFashion</span>
              <small>Fashion store</small>
            </div>
          </Link>

          {authPage ? null : (
            <>
              <nav className="site-nav">
                <Link to="/" className="site-nav__link">{t('nav_home')}</Link>
                <Link to="/products" className="site-nav__link">{t('nav_shop')}</Link>
                <Link to="/sale" className="site-nav__link">{t('nav_sale')}</Link>
                <Link to="/about" className="site-nav__link">{t('nav_about')}</Link>
              </nav>

              <div className="site-actions">
                {showCustomerActions && !location.pathname.startsWith('/admin') ? <button type="button" className="site-icon-btn site-icon-btn--badge" aria-label="Yêu thích" onClick={() => navigate('/wishlist')}><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-5 w-5"><path d="M12 21s-7-4.35-9.33-9.17C.88 8.13 3.03 5 6.47 5c1.87 0 3.53.95 4.53 2.34C12 5.95 13.66 5 15.53 5c3.44 0 5.59 3.13 3.8 6.83C19 16.65 12 21 12 21Z" fill="currentColor" opacity="0.95" /></svg>{wishlistCount > 0 ? <span>{wishlistCount}</span> : null}</button> : null}
                {showCustomerActions && !location.pathname.startsWith('/admin') ? <button type="button" className="site-icon-btn" aria-label="Xem hồ sơ" onClick={() => navigate('/profile')}><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-5 w-5"><circle cx="12" cy="8.5" r="3.5" fill="currentColor" opacity="0.9" /><path d="M4 20c1.8-3.9 5-5.8 8-5.8s6.2 1.9 8 5.8" fill="currentColor" opacity="0.9" /></svg></button> : null}
                {showCustomerActions && !location.pathname.startsWith('/admin') ? <button type="button" className="site-icon-btn" aria-label="Đơn mua" onClick={() => navigate('/orders')}>📦</button> : null}
                {showCustomerActions && !location.pathname.startsWith('/admin') ? <button type="button" className="site-icon-btn site-icon-btn--badge" aria-label="Giỏ hàng" onClick={() => navigate('/cart')}><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-5 w-5"><path d="M6 7h15l-1.5 8.5a2 2 0 0 1-2 1.6H9a2 2 0 0 1-2-1.6L5 3H2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="10" cy="20" r="1.5" fill="currentColor" /><circle cx="17" cy="20" r="1.5" fill="currentColor" /></svg>{cartCount > 0 ? <span>{cartCount}</span> : null}</button> : null}
              </div>
            </>
          )}
        </div>
      </header>
    </>
  );
}
