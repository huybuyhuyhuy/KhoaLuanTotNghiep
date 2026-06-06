import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCart, saveCart } from '../utils/cartStorage';
import { getShippingFee, getShippingLabel } from '../utils/shipping';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function getCartItemKey(item) {
  return String(item.variant_id || item.variantId || `${item.id}-${item.size || ''}-${item.color || ''}`);
}

export default function CartPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => getCart());

  useEffect(() => {
    const sync = () => setCart(getCart());
    window.addEventListener('hf-cart-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('hf-cart-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0), [cart]);
  const totalItems = useMemo(() => cart.reduce((sum, item) => sum + Number(item.quantity || 1), 0), [cart]);
  const shippingFee = getShippingFee(total);
  const grandTotal = total + shippingFee;

  const updateQty = (key, delta) => {
    const next = cart
      .map((item) => {
        if (getCartItemKey(item) !== key) return item;
        const stock = Number(item.stock || 9999);
        const nextQty = Number(item.quantity || 1) + delta;
        if (nextQty < 1) return null;
        const quantity = Math.min(stock, nextQty);
        return { ...item, quantity };
      })
      .filter(Boolean);

    saveCart(next);
  };

  const removeItem = (key) => {
    saveCart(cart.filter((item) => getCartItemKey(item) !== key));
  };

  const clearCart = () => saveCart([]);

  if (!cart.length) {
    return (
      <div className="container section">
        <div className="cart-empty">
          <p className="eyebrow">BenFashion</p>
          <h1>Giỏ hàng trống</h1>
          <p>Bạn chưa thêm sản phẩm nào vào giỏ.</p>
          <Link to="/products" className="btn btn--primary">Tiếp tục mua sắm</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="cart-page">
        <div className="cart-page__head">
          <div>
            <p className="eyebrow">BenFashion</p>
            <h1>Giỏ hàng</h1>
            <p className="page-subtitle">{cart.length} sản phẩm, {totalItems} món trong giỏ.</p>
          </div>
          <button type="button" className="btn btn--secondary" onClick={clearCart}>Xoá tất cả</button>
        </div>

        <div className="cart-layout">
          <div className="cart-items">
            {cart.map((item) => {
              const itemKey = getCartItemKey(item);
              const maxStock = Number(item.stock || 9999);
              const isAtMax = Number(item.quantity || 1) >= maxStock;
              return (
                <article key={itemKey} className="cart-item">
                  <Link to={`/products/${item.id}`} className="cart-item__image-wrap">
                    <img className="cart-item__image" src={item.image || ''} alt={item.name} />
                  </Link>
                  <div className="cart-item__body">
                    <Link to={`/products/${item.id}`} className="cart-item__name">{item.name}</Link>
                    <div className="cart-item__meta">
                      {item.size ? <span>Size {item.size}</span> : null}
                      {item.color ? <span>Màu {item.color}</span> : null}
                      <span>{formatPrice(item.price)}đ</span>
                      {item.stock ? <span>Còn {item.stock}</span> : null}
                    </div>
                    <div className="cart-item__qty-row">
                      <div className="cart-item__qty">
                        <button type="button" onClick={() => updateQty(itemKey, -1)}>-</button>
                        <span>{item.quantity}</span>
                        <button type="button" onClick={() => updateQty(itemKey, 1)} disabled={isAtMax}>+</button>
                      </div>
                      <strong className="cart-item__subtotal">{formatPrice(Number(item.price || 0) * Number(item.quantity || 1))}đ</strong>
                    </div>
                    {isAtMax ? <p className="cart-item__note">Đã đạt số lượng tối đa theo tồn kho.</p> : null}
                  </div>
                  <button type="button" className="cart-item__remove" onClick={() => removeItem(itemKey)}>Xoá</button>
                </article>
              );
            })}
          </div>

          <aside className="cart-summary">
            <p className="eyebrow">Tóm tắt đơn hàng</p>
            <h2>Tổng thanh toán</h2>
            <div className="cart-summary__row">
              <span>Tạm tính</span>
              <strong>{formatPrice(total)}đ</strong>
            </div>
            <div className="cart-summary__row cart-summary__row--muted">
              <span>Phí vận chuyển</span>
              <strong>{getShippingLabel(total)}</strong>
            </div>
            <div className="cart-summary__total">
              <span>Thành tiền</span>
              <strong>{formatPrice(grandTotal)}đ</strong>
            </div>
            <button type="button" className="btn btn--primary cart-summary__btn" onClick={() => navigate('/checkout')}>Thanh toán</button>
            <button type="button" className="btn btn--secondary cart-summary__btn" onClick={() => navigate('/products')}>Mua thêm</button>
          </aside>
        </div>
      </div>
    </div>
  );
}
