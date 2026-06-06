import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { changeCustomerPassword, changePassword, getMe, updateMe, uploadAvatarImage } from '../services/authService';
import { createMyAddress, deleteMyAddress, getMyAddresses, setDefaultMyAddress, updateMyAddress } from '../services/addressService';
import { cancelOrder, getMyOrders, getOrderStatusLabel, getPaymentStatusLabel, getOrderStatusTone } from '../services/orderService';

function getStoredUser() {
  try { return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null'); } catch { return null; }
}
function formatAddress(address) {
  if (!address) return '';
  return [address.recipient_name, address.recipient_phone, [address.street_address, address.address_detail].filter(Boolean).join(', '), [address.ward, address.district, address.province].filter(Boolean).join(', ')].filter(Boolean).join(' - ');
}
function formatDateInput(value) { if (!value) return ''; const d = new Date(value); if (Number.isNaN(d.getTime())) return String(value).slice(0, 10); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function normalizeProfile(profile) { if (!profile) return null; const fullName = profile.fullName || profile.full_name || `${profile.lastName || ''} ${profile.firstName || ''}`.trim(); const trimmed = String(fullName).trim(); const parts = trimmed ? trimmed.split(/\s+/) : []; const computedFirstName = profile.firstName || parts.pop() || ''; const computedLastName = profile.lastName || parts.join(' '); return { ...profile, fullName: trimmed, firstName: computedFirstName, lastName: computedLastName, email: profile.email || '', phone: profile.phone || '', gender: profile.gender || '', birthDate: formatDateInput(profile.birthDate || profile.birth_date || profile.birthAt || profile.birth_at || ''), avatarUrl: profile.avatarUrl || profile.avatar_url || '' }; }

const emptyAddress = { recipient_name: '', recipient_phone: '', province: '', district: '', ward: '', street_address: '', address_detail: '', is_default: false };

export default function ProfilePage() {
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);
  const [defaultAddressSaving, setDefaultAddressSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [form, setForm] = useState({ firstName: '', lastName: '', fullName: '', email: '', phone: '', address: '', gender: '', birthDate: '', avatarUrl: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [activeSection, setActiveSection] = useState('profile');

  const isAdmin = useMemo(() => user?.role === 'admin', [user]);
  const displayName = useMemo(() => user?.fullName || user?.full_name || '', [user]);
  const defaultAddress = useMemo(() => addresses.find((item) => Number(item.is_default) === 1) || addresses[0] || null, [addresses]);
  const currentAddress = useMemo(() => {
    if (defaultAddress) return formatAddress(defaultAddress);
    if (addresses.length) return formatAddress(addresses[0]);
    return '';
  }, [defaultAddress, addresses]);

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const handlePasswordChange = (field) => (e) => setPasswordForm((prev) => ({ ...prev, [field]: e.target.value }));
  const handleAddressChange = (field) => (e) => setAddressForm((prev) => ({ ...prev, [field]: field === 'is_default' ? e.target.checked : e.target.value }));
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      setError('Vui lòng chọn file ảnh');
      return;
    }
    try {
      setUploadingAvatar(true);
      setError('');
      const data = await uploadAvatarImage(file);
      const imageUrl = data?.data?.url || data?.data?.image_url || data?.url || data?.image_url || '';
      if (!imageUrl) throw new Error('Không nhận được đường dẫn ảnh');
      setForm((prev) => ({ ...prev, avatarUrl: imageUrl }));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tải ảnh đại diện');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const syncStoredUser = (profile) => {
    sessionStorage.setItem('user', JSON.stringify(profile));
    localStorage.setItem('user', JSON.stringify(profile));
  };

  const loadAddresses = async () => {
    try {
      setLoadingAddresses(true);
      const data = await getMyAddresses();
      const items = data?.data || data?.items || data || [];
      const nextItems = Array.isArray(items) ? items : [];
      setAddresses(nextItems);
    } catch (err) {
      setAddressError(err?.response?.data?.message || 'Không thể tải danh sách địa chỉ');
      setAddresses([]);
    } finally {
      setLoadingAddresses(false);
    }
  };

  useEffect(() => {
    const token = sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
    if (!token) { navigate('/login', { replace: true }); return; }

    let active = true;
    (async () => {
      try {
        const data = await getMe();
        const profile = data?.data || data?.item || data;
        if (!active) return;
        const nextUser = normalizeProfile(profile || getStoredUser());
        setUser(nextUser);
        setForm({ firstName: nextUser?.firstName || '', lastName: nextUser?.lastName || '', fullName: nextUser?.fullName || '', email: nextUser?.email || '', phone: nextUser?.phone || '', address: '', gender: nextUser?.gender || '', birthDate: formatDateInput(nextUser?.birthDate || nextUser?.birth_date || nextUser?.birthAt || nextUser?.birth_at || ''), avatarUrl: nextUser?.avatarUrl || '' });
        syncStoredUser(nextUser);
      } catch {
        const stored = getStoredUser();
        if (active && stored) {
          const nextStored = normalizeProfile(stored);
          setUser(nextStored);
          setForm({ firstName: nextStored?.firstName || '', lastName: nextStored?.lastName || '', fullName: nextStored?.fullName || '', email: nextStored?.email || '', phone: nextStored?.phone || '', address: '', gender: nextStored?.gender || '', birthDate: formatDateInput(nextStored?.birthDate || nextStored?.birth_date || nextStored?.birth_at || nextStored?.birthAt || ''), avatarUrl: nextStored?.avatarUrl || '' });
        }
      }
    })();
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (!user || isAdmin) { setLoadingOrders(false); setOrders([]); return; }
    let active = true;
    (async () => {
      try {
        setLoadingOrders(true);
        const data = await getMyOrders();
        const items = data?.data || data?.items || data || [];
        if (active) setOrders(Array.isArray(items) ? items : []);
      } catch (err) { if (active) { setOrders([]); setOrderError(err?.response?.data?.message || 'Không tìm thấy đơn hàng'); } }
      finally { if (active) setLoadingOrders(false); }
    })();
    return () => { active = false; };
  }, [user?.id, isAdmin]);

  useEffect(() => { if (!user || isAdmin) { setLoadingAddresses(false); setAddresses([]); return; } loadAddresses(); }, [user?.id, isAdmin]);

  const openCreateAddress = () => { setEditingAddress(null); setAddressForm(emptyAddress); setAddressError(''); setAddressModalOpen(true); };
  const openEditAddress = (address) => { setEditingAddress(address); setAddressForm({ recipient_name: address.recipient_name || '', recipient_phone: address.recipient_phone || '', province: address.province || '', district: address.district || '', ward: address.ward || '', street_address: address.street_address || '', address_detail: address.address_detail || '', is_default: Boolean(address.is_default) }); setAddressError(''); setAddressModalOpen(true); };
  const closeAddressModal = () => { setAddressModalOpen(false); setEditingAddress(null); setAddressForm(emptyAddress); setAddressError(''); };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setMessage(''); setError('');
    try {
      const { address, ...profileForm } = form;
      const payload = { ...profileForm, fullName: `${String(form.lastName || '').trim()} ${String(form.firstName || '').trim()}`.trim() };
      const data = await updateMe(payload);
      const updated = normalizeProfile(data?.data?.user || data?.data || data || { ...user, ...payload });
      const merged = normalizeProfile({ ...user, ...updated, ...payload });
      setUser(merged);
      setForm({ firstName: merged?.firstName || '', lastName: merged?.lastName || '', fullName: merged?.fullName || '', email: merged?.email || '', phone: merged?.phone || '', address: '', gender: merged?.gender || '', birthDate: formatDateInput(merged?.birthDate || merged?.birth_date || merged?.birthAt || merged?.birth_at || ''), avatarUrl: merged?.avatarUrl || '' });
      syncStoredUser(merged);
      setMessage('Đã cập nhật thông tin tài khoản');
    } catch (err) { setError(err?.response?.data?.message || 'Không thể cập nhật thông tin'); }
    finally { setSaving(false); }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault(); setSaving(true); setMessage(''); setError('');
    try {
      const data = user?.role === 'customer' ? await changeCustomerPassword(passwordForm) : await changePassword(passwordForm);
      const responseUser = normalizeProfile(data?.data?.user || data?.data || data || {});
      const updated = normalizeProfile({ ...user, ...responseUser });
      setUser(updated); syncStoredUser(updated); setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); setMessage('Đổi mật khẩu thành công');
    } catch (err) { setError(err?.response?.data?.message || 'Không thể đổi mật khẩu'); }
    finally { setSaving(false); }
  };

  const handleAskCancel = (order) => { setOrderError(''); setSelectedOrder(order); setConfirmOpen(true); };
  const handleCancelOrder = async () => { if (!selectedOrder) return; try { await cancelOrder(selectedOrder.id); setOrders((prev) => prev.map((order) => (order.id === selectedOrder.id ? { ...order, status: 'Cancelled' } : order))); setMessage('Hủy đơn hàng thành công.'); setOrderError(''); setConfirmOpen(false); setSelectedOrder(null); window.dispatchEvent(new Event('hf-orders-updated')); } catch (err) { setOrderError(err?.response?.data?.message || 'Đơn hàng không thể hủy.'); } };

  const submitAddress = async (e) => {
    e.preventDefault();
    setAddressSaving(true); setAddressError('');
    try {
      const payload = { ...addressForm, is_default: Boolean(addressForm.is_default) };
      await (editingAddress ? updateMyAddress(editingAddress.id, payload) : createMyAddress(payload));
      await loadAddresses();
      closeAddressModal();
      setMessage(editingAddress ? 'Đã cập nhật địa chỉ' : 'Đã thêm địa chỉ mới');
    } catch (err) { setAddressError(err?.response?.data?.message || 'Không thể lưu địa chỉ'); }
    finally { setAddressSaving(false); }
  };

  const handleDeleteAddress = async (address) => {
    if (!window.confirm(`Bạn có chắc muốn xóa địa chỉ của ${address.recipient_name || 'khách hàng này'}?`)) return;
    try {
      await deleteMyAddress(address.id);
      await loadAddresses();
      setMessage('Đã xóa địa chỉ');
    } catch (err) { setAddressError(err?.response?.data?.message || 'Không thể xóa địa chỉ'); }
  };

  const handleSetDefaultAddress = async (address) => {
    try {
      setDefaultAddressSaving(true);
      setAddressError('');
      await setDefaultMyAddress(address.id);
      await loadAddresses();
      setMessage('Đã đặt địa chỉ mặc định');
    } catch (err) {
      setAddressError(err?.response?.data?.message || 'Không thể đặt mặc định');
    } finally {
      setDefaultAddressSaving(false);
    }
  };

  const Sidebar = () => (<aside className="profile-side-menu"><h3>Danh mục</h3><button type="button" className={`profile-side-menu__item ${activeSection === 'profile' ? 'is-active' : ''}`} onClick={() => setActiveSection('profile')}>Hồ sơ</button><button type="button" className={`profile-side-menu__item ${activeSection === 'address' ? 'is-active' : ''}`} onClick={() => setActiveSection('address')}>Địa chỉ</button><button type="button" className={`profile-side-menu__item ${activeSection === 'password' ? 'is-active' : ''}`} onClick={() => setActiveSection('password')}>Đổi mật khẩu</button>{!isAdmin ? <button type="button" className={`profile-side-menu__item ${activeSection === 'orders' ? 'is-active' : ''}`} onClick={() => setActiveSection('orders')}>Đơn mua</button> : null}<button type="button" className={`profile-side-menu__item ${activeSection === 'voucher' ? 'is-active' : ''}`} onClick={() => setActiveSection('voucher')}>Kho voucher</button>{isAdmin ? <Link to="/admin" className="profile-side-menu__item profile-side-menu__item--accent">Quản lý web</Link> : null}</aside>);

  const renderContent = () => {
    if (activeSection === 'address') {
      return (
        <div className="profile-form-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
            <h2>Địa chỉ</h2>
            <button type="button" className="btn btn--primary" onClick={openCreateAddress}>+ Thêm địa chỉ</button>
          </div>
          <div className="profile-address-box">
            <p className="profile-address-box__label">Địa chỉ mặc định</p>
            <strong>{defaultAddress ? formatAddress(defaultAddress) : 'Chưa có địa chỉ'}</strong>
          </div>
          {loadingAddresses ? <div className="empty-state">Đang tải danh sách địa chỉ...</div> : null}
          {addressError ? <div className="form-error" style={{ marginTop: '12px' }}>{addressError}</div> : null}
          {!loadingAddresses && addresses.length ? (
            <div style={{ display: 'grid', gap: '16px', marginTop: '18px' }}>
              {addresses.map((address) => (
                <article key={address.id} style={{ borderRadius: '24px', padding: '18px', background: 'linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.045))', border: '1px solid rgba(255,255,255,0.10)', boxShadow: '0 18px 40px rgba(0,0,0,0.12)', display: 'flex', flexDirection: 'column', minHeight: '210px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start', flex: '1 1 auto' }}>
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <strong style={{ display: 'block', fontSize: '16px', lineHeight: 1.35 }}>{address.recipient_name}</strong>
                      <p style={{ margin: '6px 0 0', opacity: 0.8 }}>{address.recipient_phone}</p>
                      <p style={{ margin: '10px 0 0', lineHeight: 1.7, opacity: 0.95, wordBreak: 'break-word' }}>{formatAddress(address)}</p>
                    </div>
                    <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                      {Number(address.is_default) === 1 ? <span className="profile-badge" style={{ whiteSpace: 'nowrap' }}>Mặc định</span> : <button type="button" className="btn btn--secondary" onClick={() => handleSetDefaultAddress(address)} style={{ whiteSpace: 'nowrap' }} disabled={defaultAddressSaving}>{defaultAddressSaving ? 'Đang đặt...' : 'Đặt mặc định'}</button>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: '16px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <button type="button" className="btn btn--secondary" onClick={() => openEditAddress(address)} style={{ minWidth: '88px' }}>Sửa</button>
                    <button type="button" className="btn btn--danger" onClick={() => handleDeleteAddress(address)} style={{ minWidth: '88px' }}>Xóa</button>
                  </div>
                </article>
              ))}
            </div>
          ) : !loadingAddresses ? <div className="empty-state" style={{ marginTop: '16px' }}><h3>Chưa có địa chỉ</h3><p>Hãy thêm địa chỉ giao hàng để dùng cho thanh toán.</p></div> : null}
          {message ? <div className="form-success">{message}</div> : null}
        </div>
      );
    }
    if (activeSection === 'password') {
      return (<div className="profile-form-card"><h2>Đổi mật khẩu</h2><form className="profile-form profile-form--account" onSubmit={handleSavePassword}><label>Mật khẩu hiện tại<input type="password" value={passwordForm.currentPassword} onChange={handlePasswordChange('currentPassword')} placeholder="Nhập mật khẩu hiện tại" /></label><label>Mật khẩu mới<input type="password" value={passwordForm.newPassword} onChange={handlePasswordChange('newPassword')} placeholder="Nhập mật khẩu mới" /></label><label>Xác nhận mật khẩu mới<input type="password" value={passwordForm.confirmPassword} onChange={handlePasswordChange('confirmPassword')} placeholder="Nhập lại mật khẩu mới" /></label>{message ? <div className="form-success">{message}</div> : null}{error ? <div className="form-error">{error}</div> : null}<div className="profile-save-wrap"><button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Đổi mật khẩu'}</button></div></form></div>);
    }
    if (activeSection === 'voucher') return <div className="profile-placeholder-card"><h2>Kho voucher</h2><p>Danh sách voucher sẽ hiển thị tại đây.</p></div>;
    if (!isAdmin && activeSection === 'orders') {
      return (<div className="profile-order-card"><div className="profile-order-card__head"><h2>Đơn mua</h2><span className="profile-badge">{orders.length} đơn</span></div>{loadingOrders ? <div className="empty-state">Đang tải đơn hàng...</div> : orderError && !orders.length ? <div className="empty-state">{orderError}</div> : orders.length ? <div className="profile-orders" style={{ display: 'grid', gap: '16px' }}>{orders.map((order) => { const isPending = String(order.status) === 'Pending' || String(order.status) === 'Waiting'; const totalPrice = Number(order.total_amount || order.total || 0).toLocaleString('vi-VN'); return (<article key={order.id} className="order-mini-card" style={{ padding: '18px', borderRadius: '20px' }}><div className="order-mini-card__top" style={{ alignItems: 'flex-start', gap: '12px' }}><div><strong>Đơn #{order.id}</strong><p style={{ margin: '6px 0 0', fontSize: '13px', opacity: 0.75 }}>{order.createdAt || order.created_at || ''}</p></div><span className={`status-pill status-pill--${getOrderStatusTone(order.status)}`}>{getOrderStatusLabel(order.status)}</span></div><div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '12px', flexWrap: 'wrap' }}><div><p style={{ margin: 0, fontSize: '13px', opacity: 0.75 }}>Thanh toán</p><strong>{getPaymentStatusLabel(order.payment_status)}</strong></div><div><p style={{ margin: 0, fontSize: '13px', opacity: 0.75 }}>Tổng tiền</p><strong>{totalPrice}đ</strong></div></div><div className="order-mini-card__bottom" style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.08)' }}><span>{isPending ? 'Có thể hủy đơn' : 'Đơn đã được ghi nhận'}</span><div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}><Link to={`/orders/${order.id}`}>Chi tiết</Link>{isPending ? <button type="button" className="btn btn--secondary" onClick={() => handleAskCancel(order)}>Hủy đơn hàng</button> : null}</div></div></article>); })}</div> : <div className="empty-state"><h3>Chưa có đơn hàng</h3><p>Bạn chưa đặt đơn nào với tài khoản này.</p></div>}</div>);
    }
    return (<div className="profile-form-card"><h2>Thông tin cá nhân</h2><form className="profile-form profile-form--account" onSubmit={handleSave}><div className="profile-form__row"><label>Họ<input value={form.lastName} onChange={handleChange('lastName')} placeholder="Họ" /></label><label>Tên<input value={form.firstName} onChange={handleChange('firstName')} placeholder="Tên" /></label></div><label>Giới tính<select value={form.gender} onChange={handleChange('gender')}><option value="">Chọn giới tính</option><option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option></select></label><label>Ngày sinh<input type="date" value={form.birthDate} onChange={handleChange('birthDate')} /></label><label>Ảnh đại diện<input value={form.avatarUrl} onChange={handleChange('avatarUrl')} placeholder="Link ảnh đại diện" /></label><label>Số điện thoại<input value={form.phone} onChange={handleChange('phone')} placeholder="Số điện thoại" /></label><label>Email<input type="email" value={form.email} onChange={handleChange('email')} placeholder="Email" /></label><label>Địa chỉ<input value={currentAddress} readOnly placeholder="Chưa có địa chỉ giao hàng" /></label>{message ? <div className="form-success">{message}</div> : null}{error ? <div className="form-error">{error}</div> : null}<div className="profile-save-wrap"><button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thông tin'}</button></div></form></div>);
  };

  return (<div className="container section profile-page profile-page--eiser"><div className="profile-layout-eiser"><div className="profile-layout-eiser__left"><div className="profile-avatar-card"><div className="profile-avatar-card__circle" aria-hidden="true">{(displayName || 'U').slice(0, 1).toUpperCase()}</div><h2>{displayName || 'Tài khoản của tôi'}</h2><p>{user?.email || ''}</p><p className="profile-avatar-card__address">{defaultAddress ? formatAddress(defaultAddress) : currentAddress || 'Chưa có địa chỉ'}</p></div><Sidebar /></div><main className="profile-main-card">{renderContent()}</main></div>{confirmOpen ? (<div className="modal-overlay" onClick={() => setConfirmOpen(false)}><div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()}><div className="modal-card__head"><h3>Xác nhận hủy đơn</h3></div><div className="modal-card__body"><p>Bạn có chắc chắn muốn hủy đơn hàng này không?</p>{selectedOrder ? <p style={{ marginTop: '8px', opacity: 0.8 }}>{selectedOrder.order_code || `Đơn #${selectedOrder.id}`}</p> : null}{orderError ? <div className="form-error" style={{ marginTop: '12px' }}>{orderError}</div> : null}</div><div className="modal-card__actions"><button type="button" className="btn btn--secondary" onClick={() => setConfirmOpen(false)}>Không</button><button type="button" className="btn btn--danger" onClick={handleCancelOrder}>Có, hủy đơn</button></div></div></div>) : null}{addressModalOpen ? (<div className="modal-overlay" onClick={closeAddressModal}><div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '720px', width: 'min(720px, 96vw)', overflow: 'hidden' }}><div style={{ background: 'linear-gradient(135deg, rgba(168,85,247,.20), rgba(59,130,246,.12))', borderBottom: '1px solid rgba(255,255,255,.08)', padding: '18px 22px' }}><p style={{ margin: 0, fontSize: '11px', letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,.55)' }}>Quản lý địa chỉ</p><h3 style={{ margin: '6px 0 0', fontSize: '22px', fontWeight: 800 }}>{editingAddress ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</h3><p style={{ margin: '8px 0 0', color: 'rgba(255,255,255,.68)', fontSize: '14px', lineHeight: 1.6 }}>Nhập địa chỉ giao hàng đầy đủ để hệ thống sử dụng cho thanh toán và đặt hàng.</p></div><form className="modal-card__body" onSubmit={submitAddress} style={{ display: 'grid', gap: '16px', padding: '22px' }}><div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Người nhận</span><input value={addressForm.recipient_name} onChange={handleAddressChange('recipient_name')} placeholder="Nhập tên người nhận" style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Số điện thoại</span><input value={addressForm.recipient_phone} onChange={handleAddressChange('recipient_phone')} placeholder="0905xxxxxx" style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label></div><div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Tỉnh/Thành phố</span><input value={addressForm.province} onChange={handleAddressChange('province')} placeholder="Ví dụ: TP Huế" style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Quận/Huyện</span><input value={addressForm.district} onChange={handleAddressChange('district')} placeholder="Ví dụ: Phú Vang" style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Phường/Xã</span><input value={addressForm.ward} onChange={handleAddressChange('ward')} placeholder="Ví dụ: Phú Hội" style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label></div><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Địa chỉ chi tiết</span><input value={addressForm.street_address} onChange={handleAddressChange('street_address')} placeholder="Số nhà, tên đường..." style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label><label style={{ display: 'grid', gap: '8px' }}><span style={{ fontSize: '13px', color: 'rgba(255,255,255,.72)' }}>Thông tin thêm</span><input value={addressForm.address_detail} onChange={handleAddressChange('address_detail')} placeholder="Tòa nhà, căn hộ, ghi chú giao hàng..." style={{ background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.10)', borderRadius: '16px', padding: '14px 16px', color: '#fff', outline: 'none' }} /></label><label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 16px', borderRadius: '16px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }}><input type="checkbox" checked={Boolean(addressForm.is_default)} onChange={handleAddressChange('is_default')} /><span style={{ color: 'rgba(255,255,255,.82)' }}>Đặt làm địa chỉ mặc định</span></label>{addressError ? <div className="form-error">{addressError}</div> : null}<div className="modal-card__actions" style={{ justifyContent: 'flex-end', paddingTop: '6px' }}><button type="button" className="btn btn--secondary" onClick={closeAddressModal}>Hủy</button><button type="submit" className="btn btn--primary" disabled={addressSaving}>{addressSaving ? 'Đang lưu...' : 'Lưu địa chỉ'}</button></div></form></div></div>) : null}</div>);
}
