import { useEffect, useMemo, useState } from 'react';
import { createCoupon, deleteCoupon, getCouponById, getCouponStats, getCoupons, updateCoupon } from '../services/couponService';

const emptyForm = {
  id: null,
  coupon_code: '',
  name: '',
  description: '',
  discount_type: 'percentage',
  apply_type: 'all',
  discount_value: '',
  min_order_amount: '',
  max_order_amount: '',
  usage_limit: '',
  user_limit: 1,
  start_date: '',
  end_date: '',
  status: 'active',
};

function unwrap(response) {
  return response?.data?.items || response?.data || response?.items || response || [];
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('vi-VN') + 'đ';
}

function formatDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('vi-VN');
}

function normalizeCoupon(item) {
  return {
    ...item,
    id: item.id,
    coupon_code: item.coupon_code || item.couponCode || '',
    name: item.name || '',
    description: item.description || '',
    discount_type: item.discount_type || 'percentage',
    discount_value: Number(item.discount_value || 0),
    min_order_amount: Number(item.min_order_amount || 0),
    max_order_amount: Number(item.max_order_amount || 0),
    usage_limit: Number(item.usage_limit || 0),
    used_count: Number(item.used_count || 0),
    user_limit: Number(item.user_limit || 1),
    status: item.status || 'active',
  };
}

function statusLabel(status) {
  return status === 'active' ? 'Hoạt động' : 'Đã khóa';
}

function discountLabel(item) {
  return item.discount_type === 'percentage' ? `${Number(item.discount_value || 0)}%` : formatCurrency(item.discount_value);
}

function StatCard({ label, value, note }) {
  return (
    <div className="admin-card admin-stat-card" style={{ padding: 12 }}>
      <p className="eyebrow">{label}</p>
      <h3 style={{ margin: '6px 0 2px', fontSize: 22 }}>{value}</h3>
      <p style={{ margin: 0, color: 'rgba(255,255,255,.62)', fontSize: 12, lineHeight: 1.45 }}>{note}</p>
    </div>
  );
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '', startDate: '', endDate: '' });
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const normalizedCoupons = useMemo(() => coupons.map(normalizeCoupon), [coupons]);

  async function load() {
    try {
      setLoading(true);
      setError('');
      const [couponRes, statRes] = await Promise.all([
        getCoupons(filters),
        getCouponStats(filters),
      ]);
      setCoupons(Array.isArray(unwrap(couponRes)) ? unwrap(couponRes) : []);
      setStats(statRes?.data || statRes || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách coupon');
      setCoupons([]);
      setStats(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.search, filters.status, filters.startDate, filters.endDate]);

  const handleFilter = (field) => (event) => setFilters((prev) => ({ ...prev, [field]: event.target.value }));
  const handleForm = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  function openCreate() {
    setForm(emptyForm);
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function openEdit(item) {
    const coupon = normalizeCoupon(item);
    setForm({
      id: coupon.id,
      coupon_code: coupon.coupon_code,
      name: coupon.name,
      description: coupon.description,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      min_order_amount: coupon.min_order_amount,
      max_order_amount: coupon.max_order_amount || '',
      usage_limit: coupon.usage_limit,
      user_limit: coupon.user_limit,
      start_date: formatDateInput(coupon.start_date),
      end_date: formatDateInput(coupon.end_date),
      status: coupon.status,
    });
    setEditorOpen(true);
  }

  async function openDetail(id) {
    try {
      const response = await getCouponById(id);
      setDetail(normalizeCoupon(response?.data || response));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết coupon');
    }
  }

  function validateForm() {
    if (!form.coupon_code.trim()) throw new Error('Vui lòng nhập mã coupon');
    if (!form.name.trim()) throw new Error('Vui lòng nhập tên coupon');
    if (Number(form.discount_value || 0) <= 0) throw new Error('Giá trị giảm phải lớn hơn 0');
    if (form.discount_type === 'percentage' && Number(form.discount_value) > 100) throw new Error('Phần trăm giảm không được vượt 100');
    if (Number(form.user_limit || 0) < 1) throw new Error('Giới hạn mỗi khách phải từ 1 trở lên');
    if (form.start_date && form.end_date && new Date(form.start_date) > new Date(form.end_date)) throw new Error('Ngày bắt đầu không được sau ngày kết thúc');
  }

  async function submitForm(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      validateForm();
      const payload = {
        ...form,
        coupon_code: form.coupon_code.trim().toUpperCase(),
        discount_value: Number(form.discount_value || 0),
        min_order_amount: Number(form.min_order_amount || 0),
        max_order_amount: form.max_order_amount === '' ? null : Number(form.max_order_amount || 0),
        usage_limit: Number(form.usage_limit || 0),
        user_limit: Number(form.user_limit || 1),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      };
      if (form.id) {
        await updateCoupon(form.id, payload);
        setMessage('Đã cập nhật coupon');
      } else {
        await createCoupon(payload);
        setMessage('Đã thêm coupon');
      }
      setEditorOpen(false);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể lưu coupon');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(item) {
    const coupon = normalizeCoupon(item);
    try {
      await updateCoupon(coupon.id, {
        ...coupon,
        status: coupon.status === 'active' ? 'inactive' : 'active',
        start_date: formatDateInput(coupon.start_date) || null,
        end_date: formatDateInput(coupon.end_date) || null,
      });
      setMessage(coupon.status === 'active' ? 'Đã khóa coupon' : 'Đã mở khóa coupon');
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đổi trạng thái coupon');
    }
  }

  async function softDelete(id) {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mềm coupon này không?')) return;
    try {
      await deleteCoupon(id);
      setMessage('Đã xóa mềm coupon');
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa coupon');
    }
  }

  return (
    <div className="admin-page admin-coupons-page">
      <section className="page-header">
        <p className="eyebrow">Mã giảm giá</p>
        <h1>Quản lý Coupon</h1>
        <p className="page-subtitle">Tạo, kiểm soát hiệu lực và theo dõi lượt sử dụng mã giảm giá.</p>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 10 }}>
        <StatCard label="Tổng coupon" value={stats?.totalCoupons || 0} note="Tất cả mã trong hệ thống" />
        <StatCard label="Đang hoạt động" value={stats?.activeCoupons || 0} note="Có thể áp dụng" />
        <StatCard label="Hết hạn" value={stats?.expiredCoupons || 0} note="Qua ngày kết thúc" />
        <StatCard label="Tổng lượt dùng" value={stats?.totalUsages || 0} note={stats?.mostUsedCoupon?.coupon_code ? `Top: ${stats.mostUsedCoupon.coupon_code}` : 'Chưa có lượt dùng'} />
      </div>

      {message ? <div className="form-success">{message}</div> : null}
      {error ? <div className="form-error">{error}</div> : null}

      <section className="admin-card admin-coupons-list-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách coupon</p>
            <h2>Mã giảm giá</h2>
          </div>
          <button type="button" className="btn btn--primary" onClick={openCreate}>+ Thêm coupon</button>
        </div>

        <div className="admin-toolbar" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) repeat(3, minmax(120px, .65fr))', gap: 8, marginBottom: 12 }}>
          <input className="admin-search" value={filters.search} onChange={handleFilter('search')} placeholder="Tìm mã, tên coupon..." />
          <select className="admin-select admin-select--filter" value={filters.status} onChange={handleFilter('status')}>
            <option value="">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="inactive">Đã khóa</option>
          </select>
          <input type="date" value={filters.startDate} onChange={handleFilter('startDate')} />
          <input type="date" value={filters.endDate} onChange={handleFilter('endDate')} />
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table" style={{ minWidth: 820 }}>
            <thead>
              <tr>
                <th>Mã coupon</th>
                <th>Tên coupon</th>
                <th>Loại</th>
                <th>Giá trị</th>
                <th>Đơn tối thiểu</th>
                <th>Đã dùng</th>
                <th>Giới hạn</th>
                <th style={{ width: 92 }}>Trạng thái</th>
                <th style={{ width: 110 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="9">Đang tải coupon...</td></tr>
              ) : normalizedCoupons.length ? normalizedCoupons.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.coupon_code}</strong></td>
                  <td>{item.name}</td>
                  <td>{item.discount_type === 'percentage' ? 'Phần trăm' : 'Cố định'}</td>
                  <td>{discountLabel(item)}</td>
                  <td>{formatCurrency(item.min_order_amount)}</td>
                  <td>{item.used_count}</td>
                  <td>{item.usage_limit || 'Không giới hạn'} / khách {item.user_limit}</td>
                  <td><span className={`status-pill status-pill--${item.status === 'active' ? 'completed' : 'cancelled'}`}>{statusLabel(item.status)}</span></td>
                  <td>
                    <div className="admin-coupon-actions">
                      <button type="button" className="admin-icon-btn" onClick={() => openDetail(item.id)} aria-label="Chi tiết" title="Chi tiết">i</button>
                      <button type="button" className="admin-icon-btn" onClick={() => openEdit(item)} aria-label="Sửa" title="Sửa">✎</button>
                      <button type="button" className="admin-icon-btn" onClick={() => toggleStatus(item)} aria-label={item.status === 'active' ? 'Khóa' : 'Mở khóa'} title={item.status === 'active' ? 'Khóa' : 'Mở khóa'}>{item.status === 'active' ? '🔒' : '🔓'}</button>
                      <button type="button" className="admin-icon-btn admin-icon-btn--danger" onClick={() => softDelete(item.id)} aria-label="Xóa" title="Xóa">🗑</button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="9">Chưa có coupon phù hợp.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editorOpen ? (
        <div className="modal-overlay" onClick={() => setEditorOpen(false)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()} style={{ width: 'min(880px, 96vw)' }}>
            <div className="modal-card__head">
              <h3>{form.id ? 'Chỉnh sửa coupon' : 'Thêm coupon'}</h3>
              <button type="button" className="btn btn--secondary" onClick={() => setEditorOpen(false)}>Đóng</button>
            </div>
            <form className="modal-card__body" onSubmit={submitForm} style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                <label>Mã coupon<input value={form.coupon_code} onChange={handleForm('coupon_code')} placeholder="NEW10" /></label>
                <label>Tên coupon<input value={form.name} onChange={handleForm('name')} placeholder="Giảm giá khách mới" /></label>
                <label style={{ gridColumn: '1 / -1' }}>Mô tả<input value={form.description} onChange={handleForm('description')} placeholder="Mô tả ngắn về điều kiện áp dụng" /></label>
                <label>Loại giảm giá<select value={form.discount_type} onChange={handleForm('discount_type')}><option value="percentage">Phần trăm (%)</option><option value="fixed">Số tiền cố định</option></select></label>
                <label>Giá trị giảm<input type="number" min="0" value={form.discount_value} onChange={handleForm('discount_value')} /></label>
                <label>Đơn hàng tối thiểu<input type="number" min="0" value={form.min_order_amount} onChange={handleForm('min_order_amount')} /></label>
                <label>Giảm tối đa<input type="number" min="0" value={form.max_order_amount} onChange={handleForm('max_order_amount')} placeholder="Chỉ cần cho giảm %" /></label>
                <label>Giới hạn sử dụng<input type="number" min="0" value={form.usage_limit} onChange={handleForm('usage_limit')} placeholder="0 là không giới hạn" /></label>
                <label>Giới hạn mỗi khách<input type="number" min="1" value={form.user_limit} onChange={handleForm('user_limit')} /></label>
                <label>Ngày bắt đầu<input type="date" value={form.start_date} onChange={handleForm('start_date')} /></label>
                <label>Ngày kết thúc<input type="date" value={form.end_date} onChange={handleForm('end_date')} /></label>
                <label>Trạng thái<select value={form.status} onChange={handleForm('status')}><option value="active">Hoạt động</option><option value="inactive">Đã khóa</option></select></label>
              </div>
              <div className="modal-card__actions">
                <button type="button" className="btn btn--secondary" onClick={() => setEditorOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu coupon'}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {detail ? (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal-card modal-card--compact" onClick={(event) => event.stopPropagation()}>
            <div className="modal-card__head">
              <h3>{detail.coupon_code}</h3>
              <button type="button" className="btn btn--secondary" onClick={() => setDetail(null)}>Đóng</button>
            </div>
            <div className="modal-card__body" style={{ display: 'grid', gap: 12 }}>
              <p><strong>Tên:</strong> {detail.name}</p>
              <p><strong>Mô tả:</strong> {detail.description || '-'}</p>
              <p><strong>Giảm:</strong> {discountLabel(detail)}</p>
              <p><strong>Đơn tối thiểu:</strong> {formatCurrency(detail.min_order_amount)}</p>
              <p><strong>Giảm tối đa:</strong> {detail.max_order_amount ? formatCurrency(detail.max_order_amount) : '-'}</p>
              <p><strong>Lượt dùng:</strong> {detail.used_count}/{detail.usage_limit || 'Không giới hạn'}; mỗi khách {detail.user_limit}</p>
              <p><strong>Hiệu lực:</strong> {formatDate(detail.start_date)} - {formatDate(detail.end_date)}</p>
              <p><strong>Trạng thái:</strong> {statusLabel(detail.status)}</p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
