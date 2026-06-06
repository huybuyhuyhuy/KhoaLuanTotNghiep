import { useEffect, useMemo, useState } from 'react';
import { createBrand, deleteBrand, getBrands, updateBrand } from '../services/brandService';
import { getSuppliers } from '../services/supplierService';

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

const emptyForm = { id: null, name: '', slug: '', supplierId: '', orderNo: null };
const PAGE_SIZE = 6;

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function unwrapList(data) {
  const list = data?.data?.items || data?.data || data?.items || data || [];
  return Array.isArray(list) ? list : [];
}

function getBrandSupplierId(item) {
  return item?.id_supplier ?? item?.supplier_id ?? item?.supplierId ?? '';
}

function getBrandSupplierName(item) {
  return item?.supplier_name || item?.supplierName || item?.supplier?.name || '';
}

export default function AdminBrandsPage() {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersError, setSuppliersError] = useState('');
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
    return items.filter((item) => [item.name, item.slug, getBrandSupplierName(item)].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await getBrands();
      const nextItems = unwrapList(data).sort((a, b) => Number(a.id) - Number(b.id));
      setItems(nextItems);
      return nextItems;
    } catch {
      setItems([]);
      setError('Không thể tải thương hiệu');
      return [];
    } finally {
      setLoading(false);
    }
  };

  const loadSuppliers = async () => {
    try {
      setSuppliersLoading(true);
      setSuppliersError('');
      const data = await getSuppliers({ page: 1, pageSize: 500, sortBy: 'name', sortDir: 'asc' });
      const nextSuppliers = unwrapList(data).filter((supplier) => supplier?.id);
      setSuppliers(nextSuppliers);
      if (!nextSuppliers.length) {
        setSuppliersError('Chưa có nhà cung cấp trong database');
      }
    } catch {
      setSuppliers([]);
      setSuppliersError('Không thể tải nhà cung cấp từ SQL');
    } finally {
      setSuppliersLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadSuppliers();
  }, []);

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => {
      if (field === 'name') {
        return { ...prev, name: value, slug: slugify(value) };
      }
      if (field === 'slug') {
        return { ...prev, [field]: slugify(value) };
      }
      return { ...prev, [field]: value };
    });
  };
  const reset = () => { setForm(emptyForm); setError(''); setMessage(''); };
  const openCreate = () => {
    reset();
    if (!suppliers.length) loadSuppliers();
    setEditorOpen(true);
  };
  const handleEdit = (item, displayIndex) => {
    if (!suppliers.length) loadSuppliers();
    setForm({
      id: item.id,
      name: item.name || '',
      slug: item.slug || '',
      supplierId: getBrandSupplierId(item) ? String(getBrandSupplierId(item)) : '',
      orderNo: displayIndex + 1,
    });
    setEditorOpen(true);
  };
  const closeEditor = () => setEditorOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name,
        slug: form.slug || slugify(form.name),
        id_supplier: form.supplierId ? Number(form.supplierId) : null,
      };
      if (form.id) {
        await updateBrand(form.id, payload);
        setMessage('Đã cập nhật thương hiệu');
      } else {
        await createBrand(payload);
        setMessage('Đã thêm thương hiệu');
        setForm(emptyForm);
      }
      await load();
      setEditorOpen(false);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể lưu thương hiệu');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteBrand(id);
      setMessage('Đã xoá thương hiệu');
      const nextItems = await load();
      if (form.id === id) reset();
      setCurrentPage((page) => Math.max(1, Math.min(page, Math.ceil((Math.max(0, nextItems.length - 1)) / PAGE_SIZE) || 1)));
      setConfirmDelete(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xoá thương hiệu');
    }
  };

  return (
    <div className="admin-brands-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý thương hiệu</p>
        <h1>Thương hiệu</h1>
        <p className="page-subtitle">Thêm, sửa, xoá thương hiệu sản phẩm.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách</p>
            <h2>Tất cả thương hiệu</h2>
          </div>
          <div className="admin-products-toolbar">
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc slug..." />
            <button type="button" className="btn btn--primary" onClick={openCreate}>+ Thêm mới</button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Đang tải thương hiệu...</div>
        ) : paginated.length ? (
          <>
            <div className="admin-products-table">
              <div className="admin-product-row admin-product-row--header" style={{ gridTemplateColumns: '70px minmax(0, 1.15fr) minmax(0, 0.9fr) minmax(0, 1.1fr) 140px' }}>
                <div className="admin-product-row__info"><strong>STT</strong></div>
                <div className="admin-product-row__info"><strong>Tên thương hiệu</strong></div>
                <div className="admin-product-row__info"><strong>Nhà cung cấp</strong></div>
                <div className="admin-product-row__info"><strong>Slug</strong></div>
                <div className="admin-product-row__actions"><strong>Hành động</strong></div>
              </div>
              {paginated.map((item, index) => {
                const displayIndex = (currentPage - 1) * PAGE_SIZE + index;
                return (
                  <article key={item.id} className="admin-product-row" style={{ gridTemplateColumns: '70px minmax(0, 1.15fr) minmax(0, 0.9fr) minmax(0, 1.1fr) 140px' }}>
                    <div className="admin-product-row__info"><strong>{displayIndex + 1}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.name}</strong></div>
                    <div className="admin-product-row__info"><strong>{getBrandSupplierName(item) || 'Chưa chọn'}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.slug || '—'}</strong></div>
                    <div className="admin-product-row__actions">
                      <button type="button" className="icon-btn icon-btn--edit" onClick={() => handleEdit(item, displayIndex)} aria-label="Sửa" title="Sửa">✎</button>
                      <button type="button" className="icon-btn icon-btn--delete" onClick={() => setConfirmDelete({ id: item.id, name: item.name })} aria-label="Xoá" title="Xoá">🗑</button>
                    </div>
                  </article>
                );
              })}
            </div>
            {totalPages > 1 ? (
              <div className="product-pagination">
                <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>Trước</button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button key={page} type="button" className={`product-pagination__page ${currentPage === page ? 'is-active' : ''}`} onClick={() => setCurrentPage(page)}>{page}</button>
                ))}
                <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}>Sau</button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="empty-state">Chưa có thương hiệu nào.</div>
        )}
      </section>

      {editorOpen ? (
        <div className="admin-products-modal" onClick={closeEditor}>
          <div className="admin-products-modal__card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-products-modal__head">
              <div>
                <p className="eyebrow">{form.id ? 'Chỉnh sửa thương hiệu' : 'Thêm thương hiệu mới'}</p>
                <h3>{form.id ? form.name : 'Tạo thương hiệu'}</h3>
              </div>
              <button type="button" className="btn btn--secondary" onClick={closeEditor}>Đóng</button>
            </div>
            <div className="admin-products-modal__body">
              <form className="admin-products-form" onSubmit={handleSubmit}>
                <label>
                  Tên thương hiệu
                  <input value={form.name} onChange={handleChange('name')} placeholder="Tên thương hiệu" required />
                </label>
                <label>
                  Slug
                  <input value={form.slug} onChange={handleChange('slug')} placeholder="slug-thuong-hieu" />
                </label>
                <label>
                  Nhà cung cấp
                  <select value={form.supplierId} onChange={handleChange('supplierId')} disabled={suppliersLoading}>
                    <option value="">
                      {suppliersLoading ? 'Đang tải nhà cung cấp...' : 'Chọn nhà cung cấp'}
                    </option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name || `Nhà cung cấp #${supplier.id}`}{supplier.code ? ` - ${supplier.code}` : ''}{supplier.status === 'inactive' ? ' (Ngừng hợp tác)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {suppliersError ? (
                  <div className="form-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <span>{suppliersError}</span>
                    <button type="button" className="btn btn--secondary" onClick={loadSuppliers} disabled={suppliersLoading}>
                      Tải lại
                    </button>
                  </div>
                ) : null}
                {message ? <div className="form-success">{message}</div> : null}
                {error ? <div className="form-error">{error}</div> : null}
                <div className="admin-products-form__actions">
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
        description={`Bạn có chắc chắn muốn xoá ${confirmDelete?.name || 'thương hiệu này'} không? Thao tác này sẽ không thể hoàn tác.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
      />
    </div>
  );
}
