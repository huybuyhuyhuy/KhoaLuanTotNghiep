import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

function getCurrentUserKey() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
    const id = user?.id || user?.id_customer || user?.customer_id;
    return id ? `customer_${id}` : 'guest';
  } catch {
    return 'guest';
  }
}

function getWishlist() {
  try {
    const key = getCurrentUserKey();
    return JSON.parse(localStorage.getItem(`hf_wishlist_${key}`) || '[]');
  } catch {
    return [];
  }
}

function saveWishlist(items) {
  const key = getCurrentUserKey();
  localStorage.setItem(`hf_wishlist_${key}`, JSON.stringify(items));
  window.dispatchEvent(new Event('hf-wishlist-updated'));
  window.dispatchEvent(new Event('hf-wishlist-changed'));
}

export default function WishlistPage() {
  const [items, setItems] = useState(getWishlist());

  useEffect(() => {
    const sync = () => setItems(getWishlist());
    window.addEventListener('hf-wishlist-updated', sync);
    window.addEventListener('hf-wishlist-changed', sync);
    return () => {
      window.removeEventListener('hf-wishlist-updated', sync);
      window.removeEventListener('hf-wishlist-changed', sync);
    };
  }, []);

  const removeItem = (id) => {
    const next = items.filter((item) => item.id !== id);
    setItems(next);
    saveWishlist(next);
  };

  const clearAll = () => {
    setItems([]);
    saveWishlist([]);
  };

  return (
    <div className="container section">
      <div className="wishlist-page">
        <div className="wishlist-page__head">
          <div>
            <p className="eyebrow">BenFashion</p>
            <h1>Yêu thích</h1>
            <p className="page-subtitle">Danh sách sản phẩm bạn đã lưu lại.</p>
          </div>
          {items.length ? <button type="button" className="btn btn--secondary" onClick={clearAll}>Xoá tất cả</button> : null}
        </div>

        {items.length ? (
          <div className="wishlist-list">
            {items.map((item) => (
              <article key={item.id} className="wishlist-item">
                <Link to={`/products/${item.id}`} className="wishlist-item__image-wrap" aria-label={item.name}>
                  <img className="wishlist-item__image" src={item.image || ''} alt={item.name} />
                </Link>
                <div className="wishlist-item__body">
                  <div className="wishlist-item__top-row">
                    <div>
                      <Link to={`/products/${item.id}`} className="wishlist-item__title">{item.name}</Link>
                      <p className="wishlist-item__price">{Number(item.price || 0).toLocaleString('vi-VN')}đ</p>
                    </div>
                    <button type="button" className="wishlist-item__bookmark-btn" onClick={() => removeItem(item.id)} aria-label="Xoá khỏi wishlist">🔖</button>
                  </div>
                  <div className="wishlist-item__actions">
                    <Link to={`/products/${item.id}`} className="btn btn--secondary wishlist-item__btn">Xem chi tiết</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>Chưa có sản phẩm yêu thích</h3>
            <p>Bạn có thể thêm sản phẩm vào wishlist từ trang chi tiết.</p>
            <Link to="/products" className="btn btn--primary" style={{ marginTop: 16 }}>Khám phá sản phẩm</Link>
          </div>
        )}
      </div>
    </div>
  );
}
