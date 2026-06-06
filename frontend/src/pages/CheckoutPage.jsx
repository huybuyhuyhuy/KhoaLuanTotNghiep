import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getMyAddresses } from '../services/addressService';
import { createOrder, getCheckoutSummary } from '../services/orderService';
import { createMomoPayment, createVnpayPayment } from '../services/paymentService';
import { validateCoupon } from '../services/couponService';
import { getShippingFee, getShippingLabel } from '../utils/shipping';
import { getCart, saveCart } from '../utils/cartStorage';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

const paymentOptions = [
  { id: 'COD', title: 'Thanh toán khi nhận hàng', desc: 'Bạn trả tiền khi nhận hàng tại nhà.', icon: '📦' },
  { id: 'MOMO', title: 'MoMo Sandbox', desc: 'Chuyển sang cổng MoMo Sandbox để thanh toán thử nghiệm.', icon: '💳' },
  { id: 'VNPAY', title: 'VNPAY', desc: 'Thanh toán qua VNPAY Sandbox.', icon: '▦' },
];

function formatAddress(address) {
  if (!address) return '';
  return [
    address.recipient_name,
    address.recipient_phone,
    [address.street_address, address.address_detail].filter(Boolean).join(', '),
    [address.ward, address.district, address.province].filter(Boolean).join(', '),
  ].filter(Boolean).join(' - ');
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => getCart());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [checkoutSummary, setCheckoutSummary] = useState(null);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [form, setForm] = useState({ fullName: '', phone: '', address: '', note: '', paymentMethod: 'COD' });

  const selectedAddress = useMemo(() => addresses.find((item) => String(item.id) === String(selectedAddressId)) || addresses.find((item) => Number(item.is_default) === 1) || addresses[0] || null, [addresses, selectedAddressId]);
  const selectedPayment = useMemo(() => paymentOptions.find((item) => item.id === form.paymentMethod) || paymentOptions[0], [form.paymentMethod]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingAddresses(true);
        const data = await getMyAddresses();
        const items = data?.data || data?.items || data || [];
        const list = Array.isArray(items) ? items : [];
        if (!active) return;
        setAddresses(list);
        const defaultItem = list.find((item) => Number(item.is_default) === 1) || list[0] || null;
        if (defaultItem) {
          setSelectedAddressId(defaultItem.id);
          setForm((prev) => ({
            ...prev,
            fullName: defaultItem.recipient_name || '',
            phone: defaultItem.recipient_phone || '',
            address: formatAddress(defaultItem),
          }));
        }
      } catch {
        if (active) setAddresses([]);
      } finally {
        if (active) setLoadingAddresses(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const sync = () => setCart(getCart());
    window.addEventListener('hf-cart-updated', sync);
    return () => window.removeEventListener('hf-cart-updated', sync);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingSummary(true);
        const data = await getCheckoutSummary();
        if (!active) return;
        setCheckoutSummary(data?.data || data || null);
      } catch {
        if (active) setCheckoutSummary(null);
      } finally {
        if (active) setLoadingSummary(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0), [cart]);
  const rankName = checkoutSummary?.rankName || 'Bronze';
  const rankDiscountPercent = Number(checkoutSummary?.rankDiscountPercent || checkoutSummary?.discountPercent || 0);
  const rankDiscountAmount = Math.round(total * rankDiscountPercent / 100);
  const discountedTotal = Math.max(0, total - rankDiscountAmount);
  const couponDiscountAmount = Number(appliedCoupon?.discountAmount || 0);
  const couponPayableTotal = Math.max(0, discountedTotal - couponDiscountAmount);
  const shippingFee = getShippingFee(total);
  const grandTotal = couponPayableTotal + shippingFee;

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const applyCoupon = async () => {
    try {
      setCouponLoading(true);
      setCouponError('');
      setAppliedCoupon(null);
      const code = couponCode.trim().toUpperCase();
      if (!code) throw new Error('Vui lòng nhập mã giảm giá');
      const response = await validateCoupon({ couponCode: code, orderTotal: discountedTotal });
      const data = response?.data || response;
      setCouponCode(code);
      setAppliedCoupon({
        coupon: data.coupon,
        discountAmount: Number(data.discountAmount || 0),
        finalAmount: Number(data.finalAmount || 0),
      });
    } catch (err) {
      setCouponError(err?.response?.data?.message || err?.message || 'Không thể áp dụng mã giảm giá');
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponError('');
  };

  const openAddressModal = () => setAddressModalOpen(true);
  const closeAddressModal = () => setAddressModalOpen(false);
  const chooseAddress = (address) => {
    setSelectedAddressId(address?.id || null);
    setForm((prev) => ({
      ...prev,
      fullName: address?.recipient_name || '',
      phone: address?.recipient_phone || '',
      address: formatAddress(address),
    }));
    setAddressModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (!cart.length) throw new Error('Giỏ hàng không được để trống');
      const shippingAddress = (selectedAddress ? formatAddress(selectedAddress) : form.address || '').trim();
      if (!form.fullName.trim() || !form.phone.trim() || !shippingAddress) throw new Error('Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ');

      const payload = {
        shippingAddress,
        phone: form.phone.trim(),
        paymentMethod: form.paymentMethod,
        note: form.note.trim(),
        couponCode: appliedCoupon?.coupon?.coupon_code || '',
        items: cart.map((item) => ({
          productId: item.product_id || item.productId || item.id,
          variantId: item.variant_id || item.variantId,
          productIdRaw: item.product_id || item.productId || item.id,
          productName: item.name,
          size: item.size || null,
          quantity: Number(item.quantity || 1),
          price: Number(item.price || 0),
        })),
      };

      if (form.paymentMethod === 'VNPAY') {
        const pending = {
          payload,
          amount: grandTotal,
          subtotal: total,
          shippingFee,
          cart,
          createdAt: Date.now(),
        };
        const paymentRes = await createVnpayPayment({
          amount: grandTotal,
          orderInfo: `Thanh toan HieuFashionShop ${pending.createdAt}`,
        });
        const paymentData = paymentRes?.data || paymentRes;
        if (paymentData?.debug) console.log('[VNPAY debug]', paymentData.debug);
        sessionStorage.setItem('hf_pending_vnpay_payment', JSON.stringify({ ...pending, txnRef: paymentData?.txnRef }));
        window.location.href = paymentData.paymentUrl;
        return;
      }

      if (form.paymentMethod === 'MOMO') {
        const pending = {
          payload,
          amount: grandTotal,
          subtotal: total,
          shippingFee,
          cart,
          createdAt: Date.now(),
        };
        const paymentRes = await createMomoPayment({
          amount: grandTotal,
          orderInfo: `Thanh toan HieuFashionShop ${pending.createdAt}`,
        });
        const paymentData = paymentRes?.data || paymentRes;
        if (paymentData?.debug) console.log('[MoMo debug]', paymentData.debug);
        sessionStorage.setItem('hf_pending_momo_payment', JSON.stringify({ ...pending, orderId: paymentData?.orderId, requestId: paymentData?.requestId }));
        window.location.href = paymentData.paymentUrl;
        return;
      }

      await createOrder(payload);
      saveCart([]);
      setMessage('Đặt hàng thành công!');
      setTimeout(() => navigate('/order-success'), 900);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tạo đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  if (!cart.length) {
    return (
      <div className="container section">
        <div className="cart-empty">
          <p className="eyebrow">Thanh toán</p>
          <h1>Giỏ hàng trống</h1>
          <p>Bạn cần thêm sản phẩm vào giỏ trước khi thanh toán.</p>
          <Link className="btn btn--primary" to="/products">Tiếp tục mua sắm</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="checkout-page">
        <div className="checkout-page__head">
          <div>
            <p className="eyebrow">BenFashion</p>
            <h1>Thanh toán</h1>
            <p className="page-subtitle">Kiểm tra thông tin giao hàng và hoàn tất đơn hàng của bạn.</p>
          </div>
        </div>

        <div className="checkout-layout">
          <form className="checkout-form" onSubmit={handleSubmit}>
            <div className="checkout-card checkout-card--accent">
              <div className="checkout-card__head">
                <div>
                  <p className="eyebrow">Thông tin nhận hàng</p>
                  <h2>Giao đến địa chỉ của bạn</h2>
                </div>
              </div>
              <div className="checkout-form__grid">
                {false ? (
                  <>
                <label>
                  Họ và tên
                  <input value={form.fullName} onChange={handleChange('fullName')} placeholder="Nhập họ và tên" />
                </label>
                <label>
                  Số điện thoại
                  <input value={form.phone} onChange={handleChange('phone')} placeholder="Nhập số điện thoại" />
                </label>
                  </>
                ) : null}
                <label className="checkout-form__full">
                  Địa chỉ giao hàng
                  <div style={{ display: 'grid', gap: '12px' }}>
                    <div style={{ borderRadius: '20px', padding: '16px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}>
                      {loadingAddresses ? (
                        <p style={{ margin: 0, opacity: 0.7 }}>Đang tải địa chỉ...</p>
                      ) : selectedAddress ? (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                            <div>
                              <strong style={{ display: 'block', fontSize: '16px' }}>{selectedAddress.recipient_name}</strong>
                              <p style={{ margin: '6px 0 0', opacity: 0.8 }}>{selectedAddress.recipient_phone}</p>
                            </div>
                            {Number(selectedAddress.is_default) === 1 ? <span className="profile-badge">Mặc định</span> : null}
                          </div>
                          <p style={{ margin: 0, lineHeight: 1.6, opacity: 0.95 }}>{formatAddress(selectedAddress)}</p>
                        </div>
                      ) : (
                        <p style={{ margin: 0, opacity: 0.7 }}>Chưa có địa chỉ nào.</p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn--secondary" onClick={openAddressModal} disabled={!addresses.length}>Đổi địa chỉ</button>
                      {!addresses.length ? <Link className="btn btn--primary" to="/profile" style={{ textDecoration: 'none' }}>Thêm địa chỉ</Link> : null}
                    </div>
                  </div>
                </label>
                <label className="checkout-form__full">
                  Ghi chú
                  <textarea value={form.note} onChange={handleChange('note')} placeholder="Ghi chú cho đơn hàng" rows={4} />
                </label>
              </div>
            </div>

            <div className="checkout-card">
              <p className="eyebrow">Phương thức thanh toán</p>
              <h2>Chọn cách thanh toán</h2>
              <div className="checkout-payment">
                {paymentOptions.map((option) => (
                  <label key={option.id} className={`checkout-payment__item ${form.paymentMethod === option.id ? 'is-active' : ''}`}>
                    <input type="radio" name="paymentMethod" value={option.id} checked={form.paymentMethod === option.id} onChange={handleChange('paymentMethod')} />
                    <div className="checkout-payment__icon">{option.icon}</div>
                    <div className="checkout-payment__content">
                      <strong>{option.title}</strong>
                      <p>{option.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
              <div className="checkout-payment__detail">
                <div className="checkout-payment__detail-head">
                  <strong>{selectedPayment.title}</strong>
                  <span>{selectedPayment.icon}</span>
                </div>
                {selectedPayment.id === 'MOMO' ? (
                  <div className="checkout-payment__detail-box">
                    <p>Thanh toán qua MoMo Sandbox.</p>
                  </div>
                ) : selectedPayment.id === 'VNPAY' ? (
                  <div className="checkout-payment__detail-box">
                    <p>Thanh toán qua VNPAY Sandbox.</p>
                  </div>
                ) : (
                  <div className="checkout-payment__detail-box">
                    <p>Bạn sẽ thanh toán cho shipper khi nhận hàng.</p>
                  </div>
                )}
              </div>
            </div>

            {message ? <div className="form-success">{message}</div> : null}
            {error ? <div className="form-error">{error}</div> : null}

            <div className="checkout-actions">
              <button type="submit" className="btn btn--primary checkout-actions__btn" disabled={loading}>{loading ? 'Đang xử lý...' : 'Đặt hàng ngay'}</button>
              <Link className="btn btn--secondary checkout-actions__btn" to="/cart">Quay lại giỏ hàng</Link>
            </div>
          </form>

          <aside className="checkout-summary">
            <div className="checkout-card">
              <p className="eyebrow">Đơn hàng của bạn</p>
              <h2>Tổng kết</h2>
              <div className="checkout-summary__items">
                {cart.map((item) => (
                  <div key={item.variant_id || item.variantId || `${item.id}-${item.size || 'default'}-${item.color || ''}`} className="checkout-summary__item">
                    <div>
                      <strong>{item.name}</strong>
                      <p>{[item.size ? `Size ${item.size}` : null, item.color ? `Màu ${item.color}` : null].filter(Boolean).join(' - ') || 'Biến thể mặc định'} × {item.quantity}</p>
                    </div>
                    <strong>{formatPrice(Number(item.price || 0) * Number(item.quantity || 1))}đ</strong>
                  </div>
                ))}
              </div>

              <div className="checkout-summary__line"><span>Tạm tính</span><strong>{formatPrice(total)}đ</strong></div>
              <div className="checkout-summary__line checkout-summary__discount">
                <span>Giảm hạng {loadingSummary ? '...' : `${rankName} (${rankDiscountPercent}%)`}</span>
                <strong>-{formatPrice(rankDiscountAmount)}đ</strong>
              </div>
              <div className="checkout-summary__line"><span>Phí vận chuyển</span><strong>{getShippingLabel(total)}</strong></div>
              <div className="checkout-summary__total" style={{ display: 'none' }}><span>Tổng cộng</span><strong>{formatPrice(grandTotal)}đ</strong></div>
              <div style={{ display: 'grid', gap: 10, margin: '14px 0', padding: 14, borderRadius: 18, background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.10)' }}>
                <label style={{ display: 'grid', gap: 8 }}>
                  <span style={{ fontWeight: 800 }}>Mã giảm giá</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                    <input value={couponCode} onChange={(event) => { setCouponCode(event.target.value); setCouponError(''); }} placeholder="Nhập mã giảm giá" style={{ minHeight: 42, borderRadius: 14, border: '1px solid rgba(255,255,255,.12)', background: 'rgba(0,0,0,.16)', color: '#fff', padding: '0 12px' }} />
                    <button type="button" className="btn btn--secondary" onClick={applyCoupon} disabled={couponLoading}>{couponLoading ? '...' : 'Áp dụng'}</button>
                  </div>
                </label>
                {appliedCoupon ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', color: '#bbf7d0', fontWeight: 700 }}>
                    <span>Đã áp dụng {appliedCoupon.coupon?.coupon_code}</span>
                    <button type="button" onClick={removeCoupon} style={{ border: 0, background: 'transparent', color: '#fecdd3', fontWeight: 800, cursor: 'pointer' }}>Bỏ</button>
                  </div>
                ) : null}
                {couponError ? <div className="form-error" style={{ margin: 0 }}>{couponError}</div> : null}
              </div>
              <div className="checkout-summary__line checkout-summary__discount">
                <span>Giảm giá coupon</span>
                <strong>-{formatPrice(couponDiscountAmount)}đ</strong>
              </div>
              <div className="checkout-summary__total"><span>Thanh toán</span><strong>{formatPrice(grandTotal)}đ</strong></div>
            </div>
          </aside>
        </div>
      </div>

      {addressModalOpen ? (
        <div className="modal-overlay" onClick={closeAddressModal}>
          <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '760px', width: 'min(760px, 96vw)', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, rgba(168,85,247,.20), rgba(59,130,246,.12))', borderBottom: '1px solid rgba(255,255,255,.08)', padding: '18px 22px' }}>
              <p style={{ margin: 0, fontSize: '11px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Chọn địa chỉ giao hàng</p>
              <h3 style={{ margin: '6px 0 0', fontSize: '22px', fontWeight: 800 }}>Danh sách địa chỉ của bạn</h3>
              <p style={{ margin: '8px 0 0', color: 'rgba(255,255,255,.68)', fontSize: '14px', lineHeight: 1.6 }}>Chọn một địa chỉ để dùng cho đơn hàng hiện tại.</p>
            </div>
            <div style={{ padding: '22px', display: 'grid', gap: '14px' }}>
              {addresses.length ? addresses.map((address) => (
                <button
                  key={address.id}
                  type="button"
                  onClick={() => chooseAddress(address)}
                  style={{ width: '100%', textAlign: 'left', borderRadius: '22px', padding: '18px', background: String(address.id) === String(selectedAddressId) ? 'linear-gradient(180deg, rgba(168,85,247,.18), rgba(255,255,255,.06))' : 'rgba(255,255,255,.05)', border: String(address.id) === String(selectedAddressId) ? '1px solid rgba(168,85,247,.55)' : '1px solid rgba(255,255,255,.10)', boxShadow: '0 18px 40px rgba(0,0,0,0.12)', color: '#fff' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: '16px' }}>{address.recipient_name}</strong>
                      <p style={{ margin: '6px 0 0', opacity: 0.8 }}>{address.recipient_phone}</p>
                      <p style={{ margin: '10px 0 0', lineHeight: 1.6, opacity: 0.95 }}>{formatAddress(address)}</p>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                      {Number(address.is_default) === 1 ? <span className="profile-badge">Mặc định</span> : null}
                      {String(address.id) === String(selectedAddressId) ? <span style={{ fontSize: '12px', color: 'rgba(255,255,255,.72)' }}>Đang chọn</span> : null}
                    </div>
                  </div>
                </button>
              )) : <div className="empty-state"><h3>Chưa có địa chỉ</h3><p>Bạn hãy thêm địa chỉ ở trang Profile trước.</p></div>}
              <div className="modal-card__actions" style={{ justifyContent: 'space-between', paddingTop: '4px' }}>
                <Link className="btn btn--secondary" to="/profile">Quản lý địa chỉ</Link>
                <button type="button" className="btn btn--primary" onClick={closeAddressModal}>Xong</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
