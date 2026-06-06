import { useEffect, useMemo, useState } from 'react';
import { createCategory, deleteCategory, getCategories, updateCategory } from '../services/categoryService';

function ConfirmCard({ open, title, description, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="confirm-overlay" onClick={onCancel} style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0, 0, 0, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="confirm-card" onClick={(e) => e.stopPropagation()} style={{ width: 'min(520px, 100%)', borderRadius: '28px', overflow: 'hidden', boxShadow: '0 30px 80px rgba(0, 0, 0, 0.4)', background: '#fff', color: '#111827' }}>
        <div style={{ padding: '18px 20px', background: 'linear-gradient(135deg, #7c3aed 0%, #db2777 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.9 }}>Xác nhận xoá</div>
            <div style={{ fontSize: '18px', fontWeight: 700, marginTop: '4px' }}>{title}</div>
          </div>
          <button type="button" onClick={onCancel} aria-label="Đóng" style={{ width: '40px', height: '40px', borderRadius: '9999px', border: 'none', background: 'rgba(255,255,255,0.18)', color: '#fff', fontSize: '24px', lineHeight: '40px', cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ padding: '20px' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '18px', background: '#fef2f2', color: '#dc2626', display: 'grid', placeItems: 'center', fontSize: '28px', flex: '0 0 auto' }}>!</div>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: '#374151' }}>{description}</p>
              <div style={{ marginTop: '18px', display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn--secondary" onClick={onCancel} style={{ color: '#111827', fontWeight: 700, border: '1px solid #d1d5db', background: '#f3f4f6' }}>Huỷ</button>
                <button type="button" className="btn btn--danger" onClick={onConfirm}>Xoá</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const emptyForm = { id: null, name: '', slug: '', orderNo: null };
const PAGE_SIZE = 6;

export default function AdminCategoriesPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((item) => [item.name, item.slug].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [items, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await getCategories();
      const list = data?.data || data?.items || data || [];
      const nextItems = Array.isArray(list) ? [...list].sort((a, b) => Number(a.id) - Number(b.id)) : [];
      setItems(nextItems);
      return nextItems;
    } catch {
      setItems([]);
      setError('Không thể tải danh mục');
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const reset = () => { setForm(emptyForm); setError(''); setMessage(''); };
  const openCreate = () => { reset(); setEditorOpen(true); };
  const handleEdit = (item) => {
    const index = filtered.findIndex((row) => row.id === item.id);
    setForm({ id: item.id, name: item.name || '', slug: item.slug || '', orderNo: index >= 0 ? index + 1 : item.id });
    setEditorOpen(true);
  };
  const closeEditor = () => setEditorOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = { name: form.name, slug: form.slug };
      if (form.id) {
        await updateCategory(form.id, payload);
        setMessage('Đã cập nhật danh mục');
      } else {
        await createCategory(payload);
        setMessage('Đã thêm danh mục');
        setForm(emptyForm);
      }
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể lưu danh mục');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const nextItems = await deleteCategory(id).then(() => load());
      const nextTotalPages = Math.max(1, Math.ceil(nextItems.length / PAGE_SIZE));
      setMessage('Đã xoá danh mục');
      if (form.id === id) reset();
      setCurrentPage((page) => Math.max(1, Math.min(page, nextTotalPages)));
      setConfirmDelete(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xoá danh mục');
    }
  };

  return (
    <div className="admin-categories-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý danh mục</p>
        <h1>Danh mục</h1>
        <p className="page-subtitle">Thêm, sửa, xoá danh mục sản phẩm.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-card admin-categories-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách</p>
            <h2>Tất cả danh mục</h2>
          </div>
          <div className="admin-products-toolbar">
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc slug..." />
            <button type="button" className="btn btn--primary" onClick={openCreate}>+ Thêm mới</button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Đang tải danh mục...</div>
        ) : paginated.length ? (
          <div className="admin-products-table">
            <div className="admin-product-row admin-product-row--header">
              <div className="admin-product-row__info"><strong>STT</strong></div>
              <div className="admin-product-row__info"><strong>Tên danh mục</strong></div>
              <div className="admin-product-row__info"><strong>Slug</strong></div>
              <div className="admin-product-row__actions"><strong>Hành động</strong></div>
            </div>
            {paginated.map((item, index) => (
              <article key={item.id} className="admin-product-row">
                <div className="admin-product-row__info"><strong>{(currentPage - 1) * PAGE_SIZE + index + 1}</strong></div>
                <div className="admin-product-row__info"><strong>{item.name}</strong></div>
                <div className="admin-product-row__info"><strong>{item.slug || '—'}</strong></div>
                <div className="admin-product-row__actions">
                  <button type="button" className="icon-btn icon-btn--edit" onClick={() => handleEdit(item)} aria-label="Sửa" title="Sửa">✎</button>
                  <button type="button" className="icon-btn icon-btn--delete" onClick={() => setConfirmDelete({ id: item.id, name: item.name })} aria-label="Xoá" title="Xoá">🗑</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">Chưa có danh mục nào.</div>
        )}

        {totalPages > 1 ? (
          <div className="product-pagination">
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>Trước</button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button key={page} type="button" className={`product-pagination__page ${currentPage === page ? 'is-active' : ''}`} onClick={() => setCurrentPage(page)}>{page}</button>
            ))}
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}>Sau</button>
          </div>
        ) : null}
      </section>

      {editorOpen ? (
        <div className="admin-category-modal" onClick={closeEditor}>
          <div className="admin-category-modal__card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-category-modal__head">
              <div>
                <p className="eyebrow">{form.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}</p>
                <h3>{form.id ? form.name : 'Tạo danh mục'}</h3>
              </div>
              <button type="button" className="btn btn--secondary" onClick={closeEditor}>Đóng</button>
            </div>
            <div className="admin-category-modal__body">
              {message ? <div className="form-success">{message}</div> : null}
              {error ? <div className="form-error">{error}</div> : null}
              <form className="admin-form" onSubmit={handleSubmit}>
                <label>
                  Tên danh mục
                  <input value={form.name} onChange={handleChange('name')} placeholder="Tên danh mục" required />
                </label>
                <label>
                  Slug
                  <input value={form.slug} onChange={handleChange('slug')} placeholder="slug-danh-muc" />
                </label>
                <div className="admin-form__actions">
                  <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : form.id ? 'Cập nhật' : 'Thêm mới'}</button>
                  <button type="button" className="btn btn--secondary" onClick={reset}>Làm mới</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmCard
        open={Boolean(confirmDelete)}
        title={confirmDelete ? confirmDelete.name : ''}
        description={`Bạn có chắc chắn muốn xoá ${confirmDelete?.name || 'danh mục này'} không? Thao tác này sẽ không thể hoàn tác.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
      />
    </div>
  );
}
