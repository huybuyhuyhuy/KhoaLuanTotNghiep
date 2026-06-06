import { useEffect, useMemo, useState } from 'react';
import { createBanner, deleteBanner, getAdminBanners, updateBanner } from '../services/bannerService';

const initialForm = {
  title: '',
  image_url: '',
  link_url: '',
  position: 'hero',
  status: 'active',
  start_date: '',
  end_date: '',
};

function unwrap(response) {
  const data = response?.data || response || {};
  return Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [];
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('vi-VN');
}

function statusLabel(status) {
  return String(status || '').toLowerCase() === 'active' ? 'Đang hiển thị' : 'Tạm ẩn';
}

function resolveImageUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('data:') || value.startsWith('//')) return value;
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const origin = apiBase.replace(/\/api\/?$/, '');
  return value.startsWith('/') ? `${origin}${value}` : `${origin}/${value}`;
}

export default function AdminBannersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const stats = useMemo(() => ({
    total: items.length,
    active: items.filter((item) => String(item.status).toLowerCase() === 'active').length,
    hero: items.filter((item) => String(item.position).toLowerCase() === 'hero').length,
  }), [items]);

  async function loadBanners() {
    try {
      setLoading(true);
      setError('');
      const response = await getAdminBanners();
      setItems(unwrap(response));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách banner');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBanners();
  }, []);

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setMessage('');
    setError('');
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      image_url: item.image_url || '',
      link_url: item.link_url || '',
      position: item.position || 'hero',
      status: item.status || 'active',
      start_date: item.start_date ? String(item.start_date).slice(0, 10) : '',
      end_date: item.end_date ? String(item.end_date).slice(0, 10) : '',
    });
    setMessage('');
    setError('');
  }

  async function submitForm(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');

      if (!form.title.trim()) throw new Error('Vui lòng nhập tiêu đề banner');
      if (!form.image_url.trim()) throw new Error('Vui lòng nhập link ảnh banner');

      const payload = {
        ...form,
        title: form.title.trim(),
        image_url: form.image_url.trim(),
        link_url: form.link_url.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      };

      if (editingId) {
        await updateBanner(editingId, payload);
        setMessage('Đã cập nhật banner');
      } else {
        await createBanner(payload);
        setMessage('Đã tạo banner mới');
      }

      setForm(initialForm);
      setEditingId(null);
      await loadBanners();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể lưu banner');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Xóa banner "${item.title || item.id}"?`)) return;
    try {
      setSaving(true);
      setError('');
      await deleteBanner(item.id);
      setMessage('Đã xóa banner');
      await loadBanners();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa banner');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-banners-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý banner</p>
        <h1>Banner trang chủ</h1>
        <p className="page-subtitle">Tạo và quản lý banner hiển thị ở khu vực hero trang chủ.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Thống kê</p>
            <h2>{stats.total} banner · {stats.active} đang hiển thị · {stats.hero} hero</h2>
          </div>
          <button type="button" className="btn btn--secondary" onClick={resetForm}>Tạo mới</button>
        </div>
      </section>

      <section className="admin-card" style={{ marginTop: 16 }}>
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">{editingId ? 'Chỉnh sửa banner' : 'Thêm banner mới'}</p>
            <h2>{editingId ? 'Cập nhật banner' : 'Tạo banner'}</h2>
          </div>
        </div>

        <form className="admin-banner-form" onSubmit={submitForm}>
          <input value={form.title} onChange={(event) => updateField('title', event.target.value)} placeholder="Tiêu đề banner" required />
          <input value={form.image_url} onChange={(event) => updateField('image_url', event.target.value)} placeholder="Link ảnh banner" required />
          <input value={form.link_url} onChange={(event) => updateField('link_url', event.target.value)} placeholder="Link điều hướng, ví dụ /products" />
          <select value={form.position} onChange={(event) => updateField('position', event.target.value)}>
            <option value="hero">Hero</option>
            <option value="homepage">Homepage</option>
          </select>
          <select value={form.status} onChange={(event) => updateField('status', event.target.value)}>
            <option value="active">Đang hiển thị</option>
            <option value="inactive">Tạm ẩn</option>
          </select>
          <input type="date" value={form.start_date} onChange={(event) => updateField('start_date', event.target.value)} />
          <input type="date" value={form.end_date} onChange={(event) => updateField('end_date', event.target.value)} />

          {form.image_url ? (
            <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 10 }}>
              <span style={{ color: 'rgba(255,255,255,.65)', fontWeight: 700 }}>Xem trước ảnh</span>
              <div style={{ maxWidth: 520, aspectRatio: '16 / 7', borderRadius: 18, overflow: 'hidden', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.1)' }}>
                <img src={resolveImageUrl(form.image_url)} alt="Xem trước banner" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            </div>
          ) : null}

          <div className="admin-review-card__actions">
            <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Thêm banner'}</button>
            {editingId ? <button type="button" className="btn btn--secondary" onClick={resetForm}>Hủy</button> : null}
          </div>
        </form>
      </section>

      {loading ? (
        <div className="empty-state">Đang tải banner...</div>
      ) : items.length ? (
        <section className="admin-reviews-page" style={{ marginTop: 16 }}>
          {items.map((item) => (
            <article key={item.id} className="admin-review-card">
              <div className="admin-review-card__meta">
                <strong>{item.title || `Banner #${item.id}`}</strong>
                <span>{item.position || 'hero'}</span>
                <span>{statusLabel(item.status)}</span>
                <span>{formatDate(item.start_date)} → {formatDate(item.end_date)}</span>
              </div>

              <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '140px 1fr' }}>
                <div style={{ width: 140, height: 90, borderRadius: 14, overflow: 'hidden', background: 'rgba(255,255,255,0.06)' }}>
                  {item.image_url ? <img src={resolveImageUrl(item.image_url)} alt={item.title || 'Banner'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  <a href={item.link_url || '#'} target="_blank" rel="noreferrer" style={{ color: '#86c043' }}>{item.link_url || '-'}</a>
                  <small style={{ color: 'rgba(255,255,255,0.68)' }}>Ngày tạo: {formatDate(item.created_at)}</small>
                  <small style={{ color: 'rgba(255,255,255,0.68)' }}>Cập nhật: {formatDate(item.updated_at)}</small>
                </div>
              </div>

              <div className="admin-review-card__actions">
                <button type="button" className="btn btn--primary" onClick={() => startEdit(item)}>Sửa</button>
                <button type="button" className="btn btn--danger" onClick={() => handleDelete(item)} disabled={saving}>Xóa</button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="empty-state">Chưa có banner nào.</div>
      )}
    </div>
  );
}
