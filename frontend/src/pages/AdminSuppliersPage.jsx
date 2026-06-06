import { useEffect, useMemo, useState } from 'react';
import { createSupplier, deleteSupplier, getSupplierById, getSupplierStatistics, getSuppliers, updateSupplier } from '../services/supplierService';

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

const emptyForm = {
  id: null,
  code: '',
  name: '',
  representativeName: '',
  phone: '',
  email: '',
  address: '',
  note: '',
  status: 'Active',
};

const PAGE_SIZE = 3;

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN');
}

function unwrapList(data) {
  const list = data?.data || data?.items || data?.result || data || [];
  return Array.isArray(list) ? list : [];
}

function getNextSupplierCode(items) {
  const codes = (items || [])
    .map((item) => String(item.code || '').toUpperCase())
    .map((code) => {
      const match = code.match(/^SUP-(\d+)$/);
      return match ? Number(match[1]) : null;
    })
    .filter((value) => Number.isFinite(value));
  const next = codes.length ? Math.max(...codes) + 1 : 1;
  return `SUP-${String(next).padStart(3, '0')}`;
}

export default function AdminSuppliersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [serverTotal, setServerTotal] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const filtered = useMemo(() => items, [items]);
  const totalPages = Math.max(1, Math.ceil((serverTotal || filtered.length) / PAGE_SIZE));
  const paginated = useMemo(() => filtered, [filtered]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await getSuppliers({ search, page: currentPage, pageSize: PAGE_SIZE, sortBy: 'createdAt', sortDir: 'asc' });
      setItems(unwrapList(data));
      setServerTotal(Number(data?.meta?.total ?? data?.total ?? unwrapList(data).length ?? 0));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách nhà cung cấp');
      setItems([]);
      setServerTotal(0);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await getSupplierStatistics();
      setStats(data?.data || data?.item || data || null);
    } catch {
      setStats(null);
    }
  };

  useEffect(() => {
    load();
    loadStats();
  }, [search, currentPage]);

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const resetForm = () => {
    setForm(emptyForm);
    setError('');
    setMessage('');
  };

  const openCreate = async () => {
    resetForm();
    setDetail(null);
    try {
      const allData = await getSuppliers({ search: '', page: 1, pageSize: Math.max(serverTotal || 0, 1000), sortBy: 'createdAt', sortDir: 'asc' });
      const allItems = unwrapList(allData);
      setForm((prev) => ({ ...prev, id: null, code: getNextSupplierCode(allItems) }));
    } catch {
      setForm((prev) => ({ ...prev, id: null, code: getNextSupplierCode(items) }));
    }
    setEditorOpen(true);
  };

  const openEdit = async (row) => {
    try {
      const data = await getSupplierById(row.id);
      const supplier = data?.data || data?.item || data;
      setForm({
        id: supplier.id,
        code: supplier.code || '',
        name: supplier.name || '',
        representativeName: supplier.representativeName || '',
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || '',
        note: supplier.note || '',
        status: supplier.status || 'Active',
      });
      setDetail(null);
      setMessage('Đang chỉnh sửa nhà cung cấp');
      setEditorOpen(true);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể lấy chi tiết nhà cung cấp');
    }
  };

  const openDetail = async (row) => {
    try {
      const data = await getSupplierById(row.id);
      const supplier = data?.data || data?.item || data;
      setDetail(supplier);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết nhà cung cấp');
      setDetail({
        id: row.id,
        code: row.code,
        name: row.name,
        representativeName: row.representativeName,
        phone: row.phone,
        email: row.email,
        address: row.address,
        note: row.note,
        status: row.status,
        totalReceipts: row.totalReceipts,
        totalImportValue: row.totalImportValue,
        lastImportDate: row.lastImportDate,
      });
    }
  };

  const closeEditor = () => {
    setEditorOpen(false);
    resetForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = { ...form };
      if (form.id) {
        const { code, ...updatePayload } = payload;
        await updateSupplier(form.id, updatePayload);
        setMessage('Đã cập nhật nhà cung cấp thành công');
      } else {
        payload.code = String(payload.code || '').trim() || getNextSupplierCode(items);
        await createSupplier(payload);
        setMessage('Đã thêm nhà cung cấp thành công');
      }
      closeEditor();
      await load();
      await loadStats();
    } catch (err) {
      const apiMessage = String(err?.response?.data?.message || err?.message || '');
      if (/UQ_Suppliers_SupplierCode|duplicate key|trùng mã|duplicate/i.test(apiMessage)) {
        setError('Mã nhà cung cấp đã tồn tại');
      } else {
        setError(apiMessage || 'Không thể lưu nhà cung cấp');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteSupplier(id);
      setMessage('Đã xoá nhà cung cấp');
      if (detail?.id === id) setDetail(null);
      setConfirmDelete(null);
      await load();
      await loadStats();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa nhà cung cấp');
    }
  };

  const toggleSupplierActive = async (row) => {
    const nextStatus = String(row.status || '').toLowerCase() === 'inactive' ? 'Active' : 'Inactive';
    setItems((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: nextStatus } : item)));
    try {
      await updateSupplier(row.id, { ...row, status: nextStatus });
      setMessage('Đã cập nhật trạng thái nhà cung cấp');
      await loadStats();
    } catch (err) {
      setItems((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: row.status } : item)));
      setError(err?.response?.data?.message || 'Không thể cập nhật trạng thái');
    }
  };

  return (
    <div className="admin-suppliers-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý nhà cung cấp</p>
        <h1>Nhà cung cấp</h1>
        <p className="page-subtitle">Theo dõi, thêm mới và quản lý nhà cung cấp theo giao diện đồng bộ.</p>
      </section>

      {message ? <div className="form-success">{message}</div> : null}
      {error ? <div className="form-error">{error}</div> : null}

      <section className="admin-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách</p>
            <h2>Nhà cung cấp gần đây</h2>
            <p className="page-subtitle">Mỗi trang hiển thị 3 nhà cung cấp.</p>
          </div>
          <div className="admin-products-toolbar">
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo mã, nhà cung cấp, SĐT, email..." />
            <button type="button" className="btn btn--primary" onClick={openCreate}>+ Thêm mới</button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Đang tải nhà cung cấp...</div>
        ) : paginated.length ? (
          <>
            <div className="admin-products-table">
              <div className="admin-product-row admin-product-row--header" style={{ gridTemplateColumns: '70px 120px minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr) 170px' }}>
                <div className="admin-product-row__info"><strong>STT</strong></div>
                <div className="admin-product-row__info"><strong>Mã</strong></div>
                <div className="admin-product-row__info"><strong>Nhà cung cấp</strong></div>
                <div className="admin-product-row__info"><strong>Người đại diện</strong></div>
                <div className="admin-product-row__info"><strong>SĐT</strong></div>
                <div className="admin-product-row__actions"><strong>Hành động</strong></div>
              </div>
              {paginated.map((item, index) => {
                const displayIndex = (currentPage - 1) * PAGE_SIZE + index;
                return (
                  <article key={item.id} className="admin-product-row" style={{ gridTemplateColumns: '70px 120px minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr) 170px' }}>
                    <div className="admin-product-row__info"><strong>{displayIndex + 1}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.code || '—'}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.name || '—'}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.representativeName || '—'}</strong></div>
                    <div className="admin-product-row__info"><strong>{item.phone || '—'}</strong></div>
                    <div className="admin-product-row__actions">
                      <button type="button" className="supplier-toggle" onClick={() => toggleSupplierActive(item)} aria-label={String(item.status || '').toLowerCase() === 'inactive' ? 'Bật active' : 'Tắt active'} title={String(item.status || '').toLowerCase() === 'inactive' ? 'Bật active' : 'Tắt active'}>
                        <span className={`supplier-toggle__track ${String(item.status || '').toLowerCase() !== 'inactive' ? 'is-on' : ''}`}>
                          <span className="supplier-toggle__thumb" />
                        </span>
                      </button>
                      <button type="button" className="icon-btn icon-btn--view" onClick={() => openDetail(item)} aria-label="Chi tiết" title="Chi tiết">👁</button>
                      <button type="button" className="icon-btn icon-btn--edit" onClick={() => openEdit(item)} aria-label="Sửa" title="Sửa">✎</button>
                      <button type="button" className="icon-btn icon-btn--delete" onClick={() => setConfirmDelete({ id: item.id, name: item.name, code: item.code })} aria-label="Xoá" title="Xoá">🗑</button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="product-pagination">
              <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>Trước</button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <button key={page} type="button" className={`product-pagination__page ${currentPage === page ? 'is-active' : ''}`} onClick={() => setCurrentPage(page)}>{page}</button>
              ))}
              <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}>Sau</button>
            </div>
          </>
        ) : (
          <div className="empty-state">Chưa có nhà cung cấp nào.</div>
        )}
      </section>

      <div className="supplier-stats-row" style={{ display: 'flex', gap: '12px', flexWrap: 'nowrap', overflowX: 'auto' }}>
        <div className="admin-stat-card" style={{ minWidth: '140px', flex: '1 1 0', padding: '14px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}><strong style={{ fontSize: '24px', lineHeight: 1 }}>{stats?.totalSuppliers ?? 0}</strong><span style={{ fontSize: '13px' }}>Tổng nhà cung cấp</span></div>
        <div className="admin-stat-card" style={{ minWidth: '140px', flex: '1 1 0', padding: '14px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}><strong style={{ fontSize: '24px', lineHeight: 1 }}>{stats?.activeSuppliers ?? 0}</strong><span style={{ fontSize: '13px' }}>Hoạt động</span></div>
        <div className="admin-stat-card" style={{ minWidth: '140px', flex: '1 1 0', padding: '14px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}><strong style={{ fontSize: '24px', lineHeight: 1 }}>{stats?.inactiveSuppliers ?? 0}</strong><span style={{ fontSize: '13px' }}>Ngừng hợp tác</span></div>
      </div>

      {detail ? (
        <div className="admin-products-modal" onClick={() => setDetail(null)}>
          <div className="admin-products-modal__card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-products-modal__head">
              <div>
                <p className="eyebrow">Chi tiết nhà cung cấp</p>
                <h3>{detail.name}</h3>
              </div>
              <button type="button" className="btn btn--secondary" onClick={() => setDetail(null)}>Đóng</button>
            </div>
            <div className="admin-products-modal__body">
              <div className="admin-supplier-detail-grid">
                <div className="admin-panel">Mã nhà cung cấp<br /><strong>{detail.code || '—'}</strong></div>
                <div className="admin-panel">Tổng số phiếu nhập<br /><strong>{detail.totalReceipts || 0}</strong></div>
                <div className="admin-panel">Tổng giá trị nhập<br /><strong>{Number(detail.totalImportValue || 0).toLocaleString('vi-VN')}đ</strong></div>
                <div className="admin-panel">Ngày nhập gần nhất<br /><strong>{formatDate(detail.lastImportDate)}</strong></div>
              </div>
              <div className="admin-supplier-detail-card">
                <p><strong>Người đại diện:</strong> {detail.representativeName || '—'}</p>
                <p><strong>SĐT:</strong> {detail.phone || '—'}</p>
                <p><strong>Email:</strong> {detail.email || '—'}</p>
                <p><strong>Địa chỉ:</strong> {detail.address || '—'}</p>
                <p><strong>Ghi chú:</strong> {detail.note || '—'}</p>
                <p><strong>Trạng thái:</strong> {detail.status || '—'}</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {editorOpen ? (
        <div className="admin-products-modal" onClick={closeEditor}>
          <div className="admin-products-modal__card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-products-modal__head">
              <div>
                <p className="eyebrow">{form.id ? 'Chỉnh sửa nhà cung cấp' : 'Thêm nhà cung cấp mới'}</p>
                <h3>{form.id ? form.name : 'Tạo nhà cung cấp'}</h3>
              </div>
              <button type="button" className="btn btn--secondary" onClick={closeEditor}>Đóng</button>
            </div>
            <div className="admin-products-modal__body">
              <form className="admin-products-form" onSubmit={handleSubmit}>
                <div className="admin-products-form__grid">
                  <label>
                    Mã nhà cung cấp
                    <input value={form.code} onChange={handleChange('code')} placeholder="SUP-001" required readOnly title="Mã nhà cung cấp được tự động sinh và không thể sửa" />
                  </label>
                  <label>
                    Tên nhà cung cấp
                    <input value={form.name} onChange={handleChange('name')} placeholder="Tên nhà cung cấp" required />
                  </label>
                  <label>
                    Người đại diện
                    <input value={form.representativeName} onChange={handleChange('representativeName')} placeholder="Người đại diện" />
                  </label>
                  <label>
                    Số điện thoại
                    <input value={form.phone} onChange={handleChange('phone')} placeholder="Số điện thoại" required />
                  </label>
                  <label>
                    Email
                    <input type="email" value={form.email} onChange={handleChange('email')} placeholder="Email" required />
                  </label>
                  <label>
                    Trạng thái
                    <select value={form.status} onChange={handleChange('status')}>
                      <option value="Active">Hoạt động</option>
                      <option value="Inactive">Ngừng hợp tác</option>
                    </select>
                  </label>
                </div>

                <label>
                  Địa chỉ
                  <input value={form.address} onChange={handleChange('address')} placeholder="Địa chỉ nhà cung cấp" />
                </label>

                <label>
                  Ghi chú
                  <textarea value={form.note} onChange={handleChange('note')} rows={4} placeholder="Ghi chú" />
                </label>

                <div className="admin-products-form__actions">
                  <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : form.id ? 'Cập nhật' : 'Thêm mới'}</button>
                  <button type="button" className="btn btn--secondary" onClick={resetForm}>Làm mới</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmCard
        open={Boolean(confirmDelete)}
        title={confirmDelete ? `${confirmDelete.code || ''} ${confirmDelete.name || ''}`.trim() : ''}
        description={`Bạn có chắc chắn muốn xoá ${confirmDelete?.name || 'mục này'} không? Thao tác này sẽ không thể hoàn tác.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)}
      />
    </div>
  );
}
