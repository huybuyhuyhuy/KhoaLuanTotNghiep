import { useEffect, useMemo, useState } from 'react';
import { getImportReceiptStatistics, getImportReceipts, createImportReceipt, getImportReceiptById } from '../services/importReceiptService';
import { getSuppliers } from '../services/supplierService';
import { getProducts } from '../services/productService';
import { getBrands } from '../services/brandService';

const PAGE_SIZE = 8;

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}

function emptyItem() {
  return { product_id: '', brand_id: '', supplier_id: '', variant_id: '', quantity: 1, import_price: '', stock: 0, size: '', color: '', variants: [] };
}

function unwrapList(data) {
  const list = data?.data?.items || data?.data || data?.items || data || [];
  return Array.isArray(list) ? list : [];
}

function getProductSupplierId(product) {
  return product?.id_supplier ?? product?.supplier_id ?? product?.supplierId ?? '';
}

function getProductBrandId(product) {
  return product?.id_brand ?? product?.brand_id ?? product?.brandId ?? '';
}

function getProductSupplierName(product) {
  return product?.supplier_name || product?.supplierName || '';
}

export default function AdminImportReceiptsPage() {
  const [receipts, setReceipts] = useState([]);
  const [stats, setStats] = useState({ totalReceipts: 0, totalQuantity: 0, totalValue: 0 });
  const [suppliers, setSuppliers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [receiptDetail, setReceiptDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ supplier_id: '', brand_id: '', note: '', items: [emptyItem()] });

  const loadData = async () => {
    try {
      setLoading(true);
      const [receiptRes, statsRes, supplierRes, brandRes, productRes] = await Promise.all([
        getImportReceipts({ search }),
        getImportReceiptStatistics(),
        getSuppliers({ page: 1, pageSize: 200, search: '' }),
        getBrands(),
        getProducts({ page: 1, limit: 200 }),
      ]);
      setReceipts(unwrapList(receiptRes));
      const s = statsRes?.data || statsRes || {};
      setStats({ totalReceipts: Number(s.totalReceipts || 0), totalQuantity: Number(s.totalQuantity || 0), totalValue: Number(s.totalValue || 0) });
      setSuppliers(unwrapList(supplierRes));
      setBrands(unwrapList(brandRes));
      setProducts(unwrapList(productRes));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải dữ liệu nhập hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [search]);

  const totalAmount = useMemo(() => form.items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.import_price || 0), 0), [form.items]);
  const supplierById = useMemo(() => new Map(suppliers.map((supplier) => [String(supplier.id), supplier])), [suppliers]);
  const brandById = useMemo(() => new Map(brands.map((brand) => [String(brand.id), brand])), [brands]);
  const productById = useMemo(() => new Map(products.map((product) => [String(product.id), product])), [products]);
  const brandsForSupplier = useMemo(() => {
    if (!form.supplier_id) return brands;
    return brands.filter((brand) => String(brand.id_supplier ?? brand.supplier_id ?? brand.supplierId) === String(form.supplier_id));
  }, [brands, form.supplier_id]);
  const productsForForm = useMemo(() => products.filter((product) => {
    const supplierMatch = !form.supplier_id || String(getProductSupplierId(product)) === String(form.supplier_id);
    const brandMatch = !form.brand_id || String(getProductBrandId(product)) === String(form.brand_id);
    return supplierMatch && brandMatch;
  }), [products, form.supplier_id, form.brand_id]);

  const fieldWrapStyle = {
    display: 'grid',
    gap: '8px',
    padding: '14px',
    borderRadius: '18px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
  };

  const fieldLabelStyle = {
    fontSize: '13px',
    fontWeight: 700,
    color: 'rgba(255,255,255,0.82)',
  };

  const controlStyle = {
    width: '100%',
    minHeight: '46px',
    borderRadius: '12px',
    border: '1px solid rgba(148,163,184,0.55)',
    background: '#ffffff',
    color: '#0f172a',
    padding: '10px 14px',
    outline: 'none',
    boxShadow: '0 1px 2px rgba(15,23,42,0.06)',
    fontWeight: 700,
  };

  const controlReadOnlyStyle = {
    ...controlStyle,
    background: '#e2e8f0',
    color: '#0f172a',
  };

  const selectStyle = {
    ...controlStyle,
    appearance: 'none',
    paddingRight: '38px',
    cursor: 'pointer',
    backgroundImage: 'linear-gradient(45deg, transparent 50%, rgba(15,23,42,.82) 50%), linear-gradient(135deg, rgba(15,23,42,.82) 50%, transparent 50%)',
    backgroundPosition: 'calc(100% - 18px) calc(50% - 2px), calc(100% - 12px) calc(50% - 2px)',
    backgroundSize: '6px 6px, 6px 6px',
    backgroundRepeat: 'no-repeat',
  };

  const tableHeadStyle = {
    textAlign: 'left',
    padding: '14px 12px',
    color: 'rgba(255,255,255,0.82)',
    fontSize: '12px',
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  };

  const tableCellStyle = {
    padding: '10px',
    verticalAlign: 'top',
  };

  const rowHintStyle = {
    display: 'block',
    marginTop: '6px',
    color: 'rgba(255,255,255,0.55)',
    fontSize: '12px',
    lineHeight: 1.35,
  };

  const textareaStyle = {
    ...controlStyle,
    minHeight: '84px',
    resize: 'vertical',
  };

  const openModal = () => {
    setForm({ supplier_id: '', brand_id: '', note: '', items: [emptyItem()] });
    setModalOpen(true);
    setError('');
    setMessage('');
  };

  const closeModal = () => setModalOpen(false);

  const openReceiptDetail = async (receipt) => {
    try {
      setDetailOpen(true);
      setDetailLoading(true);
      setReceiptDetail(null);
      setError('');
      const data = await getImportReceiptById(receipt.id);
      setReceiptDetail(data?.data || data?.item || data || receipt);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết phiếu nhập');
      setReceiptDetail(receipt);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeReceiptDetail = () => {
    setDetailOpen(false);
    setReceiptDetail(null);
  };

  const resetItems = () => [emptyItem()];

  const handleSupplierSelect = (supplierId) => {
    setForm((prev) => ({ ...prev, supplier_id: supplierId, brand_id: '', items: resetItems() }));
  };

  const handleBrandSelect = (brandId) => {
    const brand = brandById.get(String(brandId));
    setForm((prev) => {
      const supplierId = brand ? String(brand.id_supplier ?? brand.supplier_id ?? brand.supplierId ?? '') : prev.supplier_id;
      return { ...prev, supplier_id: supplierId, brand_id: brandId, items: resetItems() };
    });
  };

  const handleItemChange = (index, field) => (e) => {
    const value = e.target.value;
    setForm((prev) => {
      const next = [...prev.items];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, items: next };
    });
  };

  const handleProductSelect = (index, productId) => {
    const product = productById.get(String(productId));
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    setForm((prev) => {
      const productBrandId = getProductBrandId(product);
      const nextBrandId = productBrandId ? String(productBrandId) : prev.brand_id;
      const selectedBrand = brandById.get(String(nextBrandId));
      const brandSupplierId = selectedBrand?.id_supplier ?? selectedBrand?.supplier_id ?? selectedBrand?.supplierId;
      const nextSupplierId = brandSupplierId ? String(brandSupplierId) : prev.supplier_id;
      const next = [...prev.items];
      next[index] = {
        ...next[index],
        product_id: productId,
        brand_id: nextBrandId,
        supplier_id: nextSupplierId,
        variant_id: '',
        stock: 0,
        size: '',
        color: '',
        variants,
      };
      return { ...prev, supplier_id: nextSupplierId, brand_id: nextBrandId, items: next };
    });
  };

  const handleVariantSelect = (index, variantId) => {
    setForm((prev) => {
      const next = [...prev.items];
      const variant = (next[index].variants || []).find((item) => String(item.id) === String(variantId));
      next[index] = { ...next[index], variant_id: variant?.id || '', size: variant?.size || '', color: variant?.color || '', stock: Number(variant?.stock || 0) };
      return { ...prev, items: next };
    });
  };

  const addItem = () => setForm((prev) => ({
    ...prev,
    items: [...prev.items, { ...emptyItem(), supplier_id: prev.supplier_id, brand_id: prev.brand_id }],
  }));
  const removeItem = (index) => setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');
      const payload = {
        supplier_id: Number(form.supplier_id || 0),
        note: form.note,
        status: 'Completed',
        items: form.items
          .filter((item) => item.product_id && item.variant_id && Number(item.quantity) > 0)
          .map((item) => ({
            product_id: Number(item.product_id),
            brand_id: Number(item.brand_id || form.brand_id || getProductBrandId(productById.get(String(item.product_id))) || 0),
            supplier_id: Number(item.supplier_id || form.supplier_id || getProductSupplierId(productById.get(String(item.product_id))) || 0),
            variant_id: Number(item.variant_id),
            quantity: Number(item.quantity),
            import_price: Number(item.import_price || 0),
          })),
      };
      const missingImportPrice = form.items.some((item) => item.product_id && item.variant_id && Number(item.quantity) > 0 && (item.import_price === '' || item.import_price === null || item.import_price === undefined));
      if (!payload.supplier_id) throw new Error('Vui lòng chọn nhà cung cấp');
      if (!payload.items.length) throw new Error('Vui lòng chọn sản phẩm và biến thể trước khi lưu');
      if (missingImportPrice) throw new Error('Vui lòng nhập giá nhập cho từng sản phẩm');
      if (payload.items.some((item) => !item.brand_id || !item.supplier_id || item.supplier_id !== payload.supplier_id)) throw new Error('Sản phẩm nhập phải đúng nhà cung cấp và thương hiệu đã chọn');
      const created = await createImportReceipt(payload);
      const createdReceipt = created?.data || created?.item || created;
      setMessage('Nhập hàng thành công');
      setModalOpen(false);
      await loadData();
      window.dispatchEvent(new Event('hf-products-updated'));
      if (createdReceipt?.id) {
        await openReceiptDetail(createdReceipt);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể nhập hàng');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-import-receipts-page admin-orders-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý nhập hàng</p>
        <h1>Nhập hàng</h1>
        <p className="page-subtitle">Ghi nhận nhập hàng, tăng tồn kho và lưu lịch sử kho tự động.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-stats admin-stats--dashboard" style={{ marginBottom: '18px' }}>
        <div className="admin-stat-card"><span className="admin-stat-card__label">Tổng phiếu nhập</span><strong>{stats.totalReceipts}</strong></div>
        <div className="admin-stat-card"><span className="admin-stat-card__label">Tổng số lượng nhập</span><strong>{stats.totalQuantity}</strong></div>
        <div className="admin-stat-card"><span className="admin-stat-card__label">Tổng giá trị</span><strong>{formatPrice(stats.totalValue)}đ</strong></div>
        <div className="admin-stat-card"><span className="admin-stat-card__label">Phiếu đang hiển thị</span><strong>{receipts.length}</strong></div>
      </section>

      <section className="admin-card admin-orders-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Phiếu nhập</p>
            <h2>Danh sách phiếu nhập hàng</h2>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo mã phiếu, nhà cung cấp, người nhập..." style={{ minWidth: '280px' }} />
            <button type="button" className="btn btn--primary" onClick={openModal}>Nhập hàng</button>
          </div>
        </div>

        {loading ? <div className="empty-state">Đang tải...</div> : receipts.length ? (
          <div className="admin-orders-list">
            {receipts.map((receipt) => (
              <article key={receipt.id} className="admin-orders-item">
                <div className="admin-orders-item__top">
                  <div>
                    <p className="admin-orders-item__code">{receipt.receipt_code || `PN-${receipt.id}`}</p>
                    <h3>{receipt.supplier_name || '—'}</h3>
                  </div>
                  <strong className="admin-orders-item__price">{formatPrice(receipt.total_amount)}đ</strong>
                </div>
                <div className="admin-orders-item__meta">
                  <span>Ngày: {formatDate(receipt.created_at)}</span>
                  <span>Trạng thái: {receipt.status || '—'}</span>
                  <span>Người nhập: {receipt.created_by_name || '—'}</span>
                  <button type="button" className="btn btn--secondary" onClick={() => openReceiptDetail(receipt)} style={{ minHeight: '38px', padding: '0 14px' }}>Chi tiết</button>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state">Chưa có phiếu nhập hàng.</div>}
      </section>

      {modalOpen ? (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ width: 'min(1120px, 96vw)', maxHeight: '92vh', overflow: 'auto' }}>
            <div className="modal-card__head"><h3>Nhập hàng</h3></div>
            <form className="modal-card__body" onSubmit={submit} style={{ display: 'grid', gap: '18px' }}>
              <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                <label style={fieldWrapStyle}>
                  <span style={fieldLabelStyle}>Nhà cung cấp</span>
                  <select value={form.supplier_id} onChange={(e) => handleSupplierSelect(e.target.value)} style={selectStyle}>
                    <option value="">Chọn nhà cung cấp</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <span style={rowHintStyle}>Chọn nhà cung cấp để lọc thương hiệu và sản phẩm.</span>
                </label>
                <label style={fieldWrapStyle}>
                  <span style={fieldLabelStyle}>Thương hiệu</span>
                  <select value={form.brand_id} onChange={(e) => handleBrandSelect(e.target.value)} style={selectStyle}>
                    <option value="">Chọn thương hiệu</option>
                    {brandsForSupplier.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                  </select>
                  <span style={rowHintStyle}>Chọn thương hiệu để tự điền nhà cung cấp và lọc sản phẩm.</span>
                </label>
                <label style={fieldWrapStyle}>
                  <span style={fieldLabelStyle}>Ghi chú</span>
                  <textarea rows={2} value={form.note} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} style={textareaStyle} placeholder="Ví dụ: Nhập bổ sung kho tháng này" />
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0 }}>Sản phẩm nhập</h4>
                <button type="button" className="btn btn--secondary" onClick={addItem}>+ Thêm dòng</button>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px', background: 'rgba(255,255,255,0.03)' }}>
                <table style={{ width: '100%', minWidth: '1120px', borderCollapse: 'separate', borderSpacing: 0 }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.05)' }}>
                      {['Sản phẩm', 'Size/Màu', 'Tồn kho', 'SL nhập', 'Giá nhập', 'Tạm tính', ''].map((h) => <th key={h} style={tableHeadStyle}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {form.items.map((item, index) => (
                      <tr key={index} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                        <td style={{ ...tableCellStyle, minWidth: '260px' }}>
                          <select value={item.product_id} onChange={(e) => handleProductSelect(index, e.target.value)} style={selectStyle}>
                            <option value="">Chọn sản phẩm</option>
                            {productsForForm.map((product) => <option key={product.id} value={product.id}>{product.name}{getProductSupplierName(product) ? ` - ${getProductSupplierName(product)}` : ''}</option>)}
                          </select>
                          <span style={rowHintStyle}>{item.product_id ? `Brand: ${brandById.get(String(item.brand_id))?.name || '—'} | Supplier: ${supplierById.get(String(item.supplier_id))?.name || '—'}` : 'Có thể chọn sản phẩm trước, hoặc lọc bằng nhà cung cấp/thương hiệu phía trên.'}</span>
                        </td>
                        <td style={{ ...tableCellStyle, minWidth: '170px' }}>
                          <select value={item.variant_id} onChange={(e) => handleVariantSelect(index, e.target.value)} disabled={!item.product_id} style={{ ...selectStyle, opacity: item.product_id ? 1 : 0.65 }}>
                            <option value="">Chọn size/màu</option>
                            {(item.variants || []).map((variant) => <option key={variant.id} value={variant.id}>{variant.size} - {variant.color}</option>)}
                          </select>
                          <span style={rowHintStyle}>{item.product_id && !item.variants.length ? 'Sản phẩm này chưa có size/màu.' : 'Biến thể sẽ được cộng tồn.'}</span>
                        </td>
                        <td style={{ ...tableCellStyle, width: '120px' }}><input value={item.stock || 0} readOnly style={{ ...controlReadOnlyStyle, textAlign: 'center' }} /></td>
                        <td style={{ ...tableCellStyle, width: '140px' }}>
                          <input type="number" min="1" value={item.quantity} onChange={handleItemChange(index, 'quantity')} style={controlStyle} />
                        </td>
                        <td style={{ ...tableCellStyle, width: '170px' }}>
                          <input type="number" min="0" value={item.import_price} onChange={handleItemChange(index, 'import_price')} style={controlStyle} placeholder="0" />
                        </td>
                        <td style={{ ...tableCellStyle, width: '150px' }}>
                          <input value={`${formatPrice(Number(item.quantity || 0) * Number(item.import_price || 0))}đ`} readOnly style={controlReadOnlyStyle} />
                        </td>
                        <td style={{ ...tableCellStyle, width: '70px' }}>
                          <button type="button" className="btn btn--danger" onClick={() => removeItem(index)} disabled={form.items.length === 1} style={{ minHeight: '46px', width: '46px', padding: 0, borderRadius: '12px' }}>X</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Tổng số lượng nhập</strong>
                <strong>{form.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Tổng giá trị nhập</strong>
                <strong>{formatPrice(totalAmount)}đ</strong>
              </div>

              <div className="modal-card__actions">
                <button type="button" className="btn btn--secondary" onClick={closeModal} disabled={saving}>Huỷ</button>
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu phiếu nhập'}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {detailOpen ? (
        <div className="modal-overlay" onClick={closeReceiptDetail}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ width: 'min(980px, 96vw)', maxHeight: '92vh', overflow: 'auto' }}>
            <div className="modal-card__head">
              <h3>Chi tiết phiếu nhập</h3>
            </div>
            <div className="modal-card__body" style={{ display: 'grid', gap: '18px' }}>
              {detailLoading ? (
                <div className="empty-state">Đang tải chi tiết...</div>
              ) : (
                <>
                  <div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                    <div className="admin-panel">Mã phiếu<br /><strong>{receiptDetail?.receipt_code || `PN-${receiptDetail?.id || ''}`}</strong></div>
                    <div className="admin-panel">Nhà cung cấp<br /><strong>{receiptDetail?.supplier_name || '—'}</strong></div>
                    <div className="admin-panel">Tổng giá trị<br /><strong>{formatPrice(receiptDetail?.total_amount)}đ</strong></div>
                    <div className="admin-panel">Trạng thái<br /><strong>{receiptDetail?.status || '—'}</strong></div>
                  </div>

                  <div style={{ display: 'grid', gap: '10px', color: 'rgba(255,255,255,.78)' }}>
                    <div>Người nhập: <strong style={{ color: '#fff' }}>{receiptDetail?.created_by_name || '—'}</strong></div>
                    <div>Ngày nhập: <strong style={{ color: '#fff' }}>{formatDate(receiptDetail?.created_at)}</strong></div>
                    <div>Ghi chú: <strong style={{ color: '#fff' }}>{receiptDetail?.note || '—'}</strong></div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div>
                      <p className="eyebrow" style={{ marginBottom: '4px' }}>Sản phẩm vừa nhập</p>
                      <h4 style={{ margin: 0 }}>Các dòng hàng trong phiếu nhập</h4>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <span className="btn btn--secondary" style={{ minHeight: '38px', padding: '0 14px' }}>{receiptDetail?.items?.length || 0} dòng</span>
                      <span className="btn btn--secondary" style={{ minHeight: '38px', padding: '0 14px' }}>
                        Tổng SL: {(receiptDetail?.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
                      </span>
                    </div>
                  </div>

                  <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px', background: 'rgba(255,255,255,0.03)' }}>
                    <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'separate', borderSpacing: 0 }}>
                      <thead>
                        <tr style={{ background: 'rgba(255,255,255,0.05)' }}>
                          {['Sản phẩm', 'SKU', 'Size/Màu', 'Số lượng', 'Giá nhập', 'Thành tiền'].map((h) => <th key={h} style={tableHeadStyle}>{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {(receiptDetail?.items || []).length ? receiptDetail.items.map((item) => (
                          <tr key={item.id}>
                            <td style={tableCellStyle}><strong>{item.product_name || '—'}</strong></td>
                            <td style={tableCellStyle}>{item.sku || '—'}</td>
                            <td style={tableCellStyle}>{[item.size, item.color].filter(Boolean).join(' - ') || '—'}</td>
                            <td style={tableCellStyle}>{item.quantity}</td>
                            <td style={tableCellStyle}>{formatPrice(item.import_price)}đ</td>
                            <td style={tableCellStyle}>{formatPrice(item.subtotal)}đ</td>
                          </tr>
                        )) : (
                          <tr><td colSpan={6} style={{ ...tableCellStyle, textAlign: 'center', color: 'rgba(255,255,255,.62)' }}>Phiếu nhập chưa có dòng sản phẩm.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="modal-card__actions">
                    <button type="button" className="btn btn--secondary" onClick={closeReceiptDetail}>Đóng</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
