import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthPromptModal from './AuthPromptModal';
import { getCart } from '../utils/cartStorage';
import { getCurrentUserKey, isCustomerAuthenticated } from '../utils/authUtils';

function getWishlist() {
  try {
    const userKey = getCurrentUserKey();
    return JSON.parse(localStorage.getItem(`hf_wishlist_${userKey}`) || '[]');
  } catch {
    return [];
  }
}

function saveWishlist(items) {
  const userKey = getCurrentUserKey();
  localStorage.setItem(`hf_wishlist_${userKey}`, JSON.stringify(items));
  window.dispatchEvent(new Event('hf-wishlist-updated'));
}

function getImage(product) {
  return product?.image || product?.thumbnail || product?.main_image || product?.images?.[0]?.image_url || product?.images?.[0]?.url || product?.images?.[0] || '';
}

function getDiscountPercent(product) {
  const base = Number(product?.price || 0);
  const sale = roundSalePrice(product?.sale_price || product?.discount_price || 0);
  if (!base || !sale || sale >= base) return 0;
  return Math.round(((base - sale) / base) * 100);
}

function roundSalePrice(value) {
  const amount = Number(value || 0);
  if (!amount) return 0;
  return Math.ceil(amount / 1000) * 1000;
}

function getCurrentUserRole() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
    return user?.role || sessionStorage.getItem('role') || localStorage.getItem('role') || '';
  } catch {
    return '';
  }
}

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const image = getImage(product);
  const price = product.sale_price || product.discount_price
    ? roundSalePrice(product.sale_price || product.discount_price)
    : Number(product.price || 0);
  const discountPercent = getDiscountPercent(product);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const isAuthenticated = isCustomerAuthenticated();
  const isAdmin = getCurrentUserRole() === 'admin';

  useEffect(() => {
    const syncWishlist = () => {
      const wishlist = getWishlist();
      setIsWishlisted(wishlist.some((item) => item.id === product.id));
    };

    syncWishlist();
    window.addEventListener('hf-wishlist-updated', syncWishlist);
    return () => window.removeEventListener('hf-wishlist-updated', syncWishlist);
  }, [product.id]);

  const addToCart = () => {
    if (!isAuthenticated) {
      setShowLoginPrompt(true);
      return;
    }
    navigate(`/products/${product.id}`);
  };

  const handleLoginOk = () => {
    setShowLoginPrompt(false);
    navigate('/login');
  };

  const toggleWishlist = () => {
    if (!isAuthenticated) {
      setShowLoginPrompt(true);
      setIsWishlisted(false);
      return;
    }

    const wishlist = getWishlist();
    const next = isWishlisted
      ? wishlist.filter((item) => item.id !== product.id)
      : [...wishlist, { id: product.id, name: product.name, price, image }];

    saveWishlist(next);
    setIsWishlisted(!isWishlisted);
  };

  return (
    <article className="product-card">
      <AuthPromptModal open={showLoginPrompt} onClose={() => setShowLoginPrompt(false)} onLogin={handleLoginOk} />
      <Link to={`/products/${product.id}`} className="product-card__image-wrap" aria-label={product.name}>
        <img className="product-card__image" src={image} alt={product.name} />
        {discountPercent > 0 ? <span className="product-card__sale-badge">-{discountPercent}%</span> : null}
      </Link>
      <div className="product-card__body">
        <Link to={`/products/${product.id}`} className="product-card__title-link">
          <p className="product-card__brand">{product.brand_name || product.brand}</p>
          <h3 className="product-card__title">{product.name}</h3>
        </Link>
        <Link to={`/products/${product.id}`} className="product-card__price-link">
          <div className="product-card__price-row">
            <span className="product-card__price">{price.toLocaleString('vi-VN')}đ</span>
            {discountPercent > 0 ? <span className="product-card__old">{Number(product.price).toLocaleString('vi-VN')}đ</span> : null}
          </div>
        </Link>
        <p className="product-card__material">Chất liệu: {product.material || 'Đang cập nhật'}</p>
        {!isAdmin ? (
          <div className="product-card__actions">
            <button type="button" className="product-card__btn product-card__btn--primary" onClick={addToCart}>Thêm giỏ</button>
            <button
              type="button"
              className={`product-card__btn product-card__btn--icon ${isWishlisted ? 'is-wishlisted' : ''}`}
              onClick={toggleWishlist}
              aria-label="Yêu thích"
            >
              {isWishlisted ? '♥' : '♡'}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
