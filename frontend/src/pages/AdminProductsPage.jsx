import { useEffect, useMemo, useRef, useState } from 'react';
import { createProduct, deleteProduct, getMaterials, getProducts, updateProduct, uploadProductImage } from '../services/productService';
import { getCategories } from '../services/categoryService';
import { getBrands } from '../services/brandService';

const MATERIAL_OPTIONS = ['Cotton', 'Kaki', 'Denim', 'Polyester', 'Linen', 'Nỉ', 'Thun lạnh', 'Vải dù', 'Da PU'];
const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL'];
const COLOR_OPTIONS = ['Đen', 'Trắng', 'Xanh', 'Xám', 'Nâu', 'Be', 'Đỏ'];
const emptyForm = { id: null, sku: '', name: '', image: '', images: [''], price: '', discount_price: '', description: '', material: '', gender: 'unisex', status: 'active', id_category: '', id_brand: '', categoryName: '', brandName: '', is_new: false, is_best_seller: false, variants: [] };

function normalizeImages(images) {
  if (Array.isArray(images)) return images.map((item) => (typeof item === 'string' ? item.trim() : (item?.image_url || item?.url || item?.src || item?.path || item?.image || ''))).filter(Boolean);
  if (typeof images === 'string') return images.split('\n').map((item) => item.trim()).filter(Boolean);
  return [];
}
function getPrimaryImage(images, fallback = '') { return normalizeImages(images)[0] || fallback || ''; }
function isValidNumberLike(value) { return value !== '' && value !== null && value !== undefined && !Number.isNaN(Number(value)); }
function getDiscountPercent(price, discountPrice) {
  const base = Number(price || 0);
  const sale = Number(discountPrice || 0);
  if (!base || !sale || sale >= base) return '';
  return Math.round(((base - sale) / base) * 100);
}
function getDiscountPriceFromPercent(price, percent) {
  const base = Number(price || 0);
  const rate = Number(percent || 0);
  if (!base || !rate || rate <= 0 || rate >= 100) return null;
  return Math.ceil((base * (100 - rate) / 100) / 1000) * 1000;
}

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

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [materialDropdownOpen, setMaterialDropdownOpen] = useState(false);
  const materialWrapRef = useRef(null);
  const imageInputRef = useRef(null);
  const pageSize = 6;

  useEffect(() => { (async () => { try { const [catRes, brandRes, materialRes] = await Promise.all([getCategories(), getBrands(), getMaterials()]); setCategories(catRes?.data || catRes || []); setBrands(brandRes?.data || brandRes || []); const rawMaterials = materialRes?.data || materialRes || []; setMaterials(Array.from(new Set((Array.isArray(rawMaterials) ? rawMaterials : []).map((item) => String(item || '').trim()).filter(Boolean)))); } catch { setCategories([]); setBrands([]); setMaterials([]); } })(); }, []);
  useEffect(() => {
    const onClickOutside = (event) => {
      if (materialWrapRef.current && !materialWrapRef.current.contains(event.target)) {
        setMaterialDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);
  const categoryOptions = categories.map((item) => ({ value: String(item.id), label: item.name }));
  const brandOptions = brands.map((item) => ({ value: String(item.id), label: item.name }));

  const filteredProducts = useMemo(() => (!search.trim() ? products : products.filter((item) => [item.name, item.sku, item.brand_name, item.category_name].some((v) => String(v || '').toLowerCase().includes(search.toLowerCase())))), [products, search]);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const paginatedProducts = useMemo(() => filteredProducts.slice((currentPage - 1) * pageSize, (currentPage - 1) * pageSize + pageSize), [filteredProducts, currentPage]);
  const emitProductSync = () => {
    const stamp = String(Date.now());
    localStorage.setItem('hf_products_updated_at', stamp);
    window.dispatchEvent(new Event('hf-products-updated'));
  };

  const loadProducts = async () => { try { setLoading(true); const response = await getProducts({ page: 1, limit: 100, sort: 'latest' }); const items = response?.data || response?.items || []; setProducts(Array.isArray(items) ? items : []); setCurrentPage(1); } catch { setProducts([]); setError('Không thể tải danh sách sản phẩm'); } finally { setLoading(false); } };
  useEffect(() => { loadProducts(); }, []);
  const resetForm = () => { setForm(emptyForm); setError(''); setMessage(''); setMaterialDropdownOpen(false); };
  const openCreate = () => { resetForm(); setMaterialDropdownOpen(false); setIsEditorOpen(true); };
  const closeEditor = () => { setIsEditorOpen(false); setMaterialDropdownOpen(false); setForm(emptyForm); };
  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const handleMaterial = (e) => setForm((prev) => ({ ...prev, material: e.target.value }));
  const selectMaterial = (value) => { setForm((prev) => ({ ...prev, material: value })); setMaterialDropdownOpen(false); };
  const handleMaterialFocus = () => setMaterialDropdownOpen(true);
  const handleMaterialBlur = () => setTimeout(() => setMaterialDropdownOpen(false), 150);
  const handleMaterialKeyDown = (e) => {
    if (e.key === 'Escape') setMaterialDropdownOpen(false);
  };
  const handleVariantChange = (index, field) => (e) => setForm((prev) => { const next = [...prev.variants]; next[index] = { ...next[index], [field]: e.target.value }; return { ...prev, variants: next }; });
  const addVariant = () => setForm((prev) => ({ ...prev, variants: [...(prev.variants || []), { size: 'S', color: 'Đen', stock: 0, sku_suffix: '' }] }));
  const removeVariant = (index) => setForm((prev) => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }));
  const handleImageFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    try {
      setUploadingImages(true);
      setError('');
      const uploaded = [];
      for (const file of files) {
        const response = await uploadProductImage(file);
        const imageUrl = response?.data?.url || response?.url || response?.data?.image_url || response?.image_url;
        if (imageUrl) uploaded.push(imageUrl);
      }
      if (!uploaded.length) throw new Error('Không upload được ảnh sản phẩm');
      setForm((prev) => {
        const currentImages = normalizeImages(prev.images);
        const nextImages = Array.from(new Set([...currentImages, ...uploaded]));
        return { ...prev, images: nextImages, image: nextImages[0] || '' };
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không upload được ảnh sản phẩm');
    } finally {
      setUploadingImages(false);
    }
  };
  const removeImageField = (index) => setForm((prev) => {
    const nextImages = normalizeImages(prev.images).filter((_, i) => i !== index);
    return { ...prev, images: nextImages, image: nextImages[0] || '' };
  });
  const handleEdit = (product) => { const images = normalizeImages([product.image, ...(product.images || []).map((img) => img.image_url || img.url || img)]); const uniqueImages = Array.from(new Set(images)); const materialValue = String(product.material || product.material_name || product.materialName || product.chat_lieu || '').trim(); setForm({ id: product.id, sku: product.sku || '', name: product.name || '', image: uniqueImages[0] || product.image || '', images: uniqueImages.length ? uniqueImages : [product.image || ''], price: product.price ?? '', discount_price: getDiscountPercent(product.price, product.discount_price), description: product.description || '', material: materialValue, gender: product.gender || 'unisex', status: product.status || 'active', id_category: String(product.id_category || product.category_id || product.categoryId || ''), id_brand: String(product.id_brand || product.brand_id || product.brandId || ''), categoryName: product.categoryName || product.category_name || '', brandName: product.brandName || product.brand_name || '', is_new: Boolean(product.is_new), is_best_seller: Boolean(product.is_best_seller), variants: Array.isArray(product.variants) ? product.variants.map((variant) => ({ size: variant.size || 'S', color: variant.color || 'Đen', stock: variant.stock ?? 0, sku_suffix: variant.sku_suffix || '' })) : [] }); setMessage('Đang chỉnh sửa sản phẩm'); setError(''); setIsEditorOpen(true); };
  const handleSubmit = async (e) => { e.preventDefault(); setSaving(true); setError(''); setMessage(''); try { const selectedCategoryId = Number(form.id_category || 0); const selectedBrandId = Number(form.id_brand || 0); const discountPercent = isValidNumberLike(form.discount_price) ? Number(form.discount_price) : 0; if (discountPercent < 0 || discountPercent >= 100) throw new Error('Phần trăm giảm giá phải từ 0 đến dưới 100'); const payload = { sku: form.sku, name: form.name, image: getPrimaryImage(form.images, form.image), price: Number(form.price || 0), discount_price: getDiscountPriceFromPercent(form.price, discountPercent), description: form.description, material: form.material, gender: form.gender, status: form.status, id_category: selectedCategoryId, id_brand: selectedBrandId, is_new: form.is_new, is_best_seller: form.is_best_seller, images: normalizeImages(form.images), variants: (form.variants || []).filter((v) => v.size && v.color).map((variant) => ({ size: variant.size, color: variant.color, stock: Number(variant.stock || 0), sku_suffix: variant.sku_suffix || null })) }; if (!payload.id_category || !payload.id_brand) throw new Error('Vui lòng chọn danh mục và thương hiệu hợp lệ'); if (form.id) { await updateProduct(form.id, payload); setMessage('Đã cập nhật sản phẩm thành công'); emitProductSync(); await loadProducts(); return; } await createProduct(payload); setMessage('Thêm sản phẩm thành công'); emitProductSync(); resetForm(); await loadProducts(); } catch (err) { const status = err?.response?.status; const apiMessage = err?.response?.data?.message || err?.message || 'Không thể lưu sản phẩm'; setError(status === 409 || /trùng|duplicate/i.test(apiMessage) ? (apiMessage.includes('SKU') ? apiMessage : 'SKU bị trùng, vui lòng chọn SKU khác') : apiMessage); } finally { setSaving(false); } };
  const handleDelete = async (id) => { try { await deleteProduct(id); setMessage('Đã xoá sản phẩm'); await loadProducts(); if (form.id === id) resetForm(); setConfirmDelete(null); } catch (err) { setError(err?.response?.data?.message || 'Không thể xoá sản phẩm'); } };

  return (
    <div className="admin-products-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý sản phẩm</p>
        <h1>Sản phẩm</h1>
        <p className="page-subtitle">Thêm, sửa, xoá sản phẩm và ảnh hiển thị.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-card admin-products-list-card admin-products-products-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách</p>
            <h2>Tất cả sản phẩm</h2>
          </div>
          <div className="admin-products-toolbar">
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên, SKU, danh mục..." />
            <button type="button" className="btn btn--primary" onClick={openCreate}>+ Thêm sản phẩm</button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Đang tải sản phẩm...</div>
        ) : paginatedProducts.length ? (
          <div className="admin-products-list">
            {paginatedProducts.map((product, index) => {
              const displayIndex = (currentPage - 1) * pageSize + index;
              const totalStock = Array.isArray(product.variants) ? product.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0) : 0;
              return (
                <article key={product.id} className="admin-products-item">
                  <div className="admin-products-item__thumb">
                    <img src={product.image || ''} alt={product.name} />
                  </div>
                  <div className="admin-products-item__content">
                    <div className="admin-products-item__top">
                      <div>
                        <p className="admin-products-item__index">#{displayIndex + 1}</p>
                        <h3>{product.name}</h3>
                        <p className="admin-products-item__meta">SKU: {product.sku || '—'} · {product.category_name || product.categoryName || 'Chưa có danh mục'}</p>
                      </div>
                      <strong className="admin-products-item__price">{Number(product.price || 0).toLocaleString('vi-VN')}đ</strong>
                    </div>
                    <div className="admin-products-item__bottom">
                      <span>Tồn kho: {totalStock}</span>
                      <div className="admin-products-item__actions">
                        <button type="button" className="btn btn--secondary" onClick={(e) => handleEdit(product, e)}>Sửa</button>
                        <button type="button" className="btn btn--danger" onClick={() => setConfirmDelete({ id: product.id, name: product.name, sku: product.sku })}>Xoá</button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">Chưa có sản phẩm nào.</div>
        )}

        {totalPages > 1 ? (
          <div className="product-pagination">
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1}>Trước</button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => <button key={page} type="button" className={`product-pagination__page ${currentPage === page ? 'is-active' : ''}`} onClick={() => setCurrentPage(page)}>{page}</button>)}
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages}>Sau</button>
          </div>
        ) : null}
      </section>

      <ConfirmCard open={Boolean(confirmDelete)} title={confirmDelete ? `${confirmDelete.name}` : ''} description={`Bạn có chắc chắn muốn xoá ${confirmDelete?.name || 'sản phẩm này'} không? Thao tác này sẽ không thể hoàn tác.`} onCancel={() => setConfirmDelete(null)} onConfirm={() => confirmDelete && handleDelete(confirmDelete.id)} />

      {isEditorOpen ? (
        <div className="admin-products-modal" onClick={closeEditor}>
          <div className="admin-products-modal__card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-products-modal__head">
              <div>
                <p className="eyebrow">{form.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</p>
                <h3>{form.id ? form.name : 'Tạo sản phẩm'}</h3>
              </div>
              <button type="button" className="btn btn--secondary" onClick={closeEditor}>Đóng</button>
            </div>

            <div className="admin-products-modal__body">
              <form className="admin-products-form" onSubmit={handleSubmit}>
                <div className="admin-products-form__grid">
                  <label>SKU<input value={form.sku} onChange={handleChange('sku')} placeholder="Mã SKU" required readOnly={Boolean(form.id)} title={form.id ? 'SKU của sản phẩm đã có không thể sửa' : ''} /></label>
                  <label>Tên sản phẩm<input value={form.name} onChange={handleChange('name')} placeholder="Tên sản phẩm" required /></label>
                  <label ref={materialWrapRef} className="admin-products-material">
                    Chất liệu
                    <input value={form.material} onChange={handleMaterial} onFocus={handleMaterialFocus} onBlur={handleMaterialBlur} onKeyDown={handleMaterialKeyDown} placeholder="Nhập hoặc chọn chất liệu" autoComplete="off" />
                    <button type="button" className="admin-products-material__toggle" onClick={() => setMaterialDropdownOpen((open) => !open)}>▾</button>
                    {materialDropdownOpen ? (
                      <div className="admin-products-material__menu">
                        {Array.from(new Set([...MATERIAL_OPTIONS, ...materials]))
                          .filter((item) => String(item || '').toLowerCase().includes(String(form.material || '').toLowerCase()))
                          .map((item) => <button key={item} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => selectMaterial(item)}>{item}</button>)}
                        {!Array.from(new Set([...MATERIAL_OPTIONS, ...materials])).some((item) => String(item || '').toLowerCase().includes(String(form.material || '').toLowerCase())) ? <div className="admin-products-material__empty">Không có gợi ý phù hợp</div> : null}
                      </div>
                    ) : null}
                  </label>
                  <label>Giá<input type="number" value={form.price} onChange={handleChange('price')} placeholder="Giá" required /></label>
                  <label>Giảm giá (%)<input type="number" min="0" max="99" value={form.discount_price} onChange={handleChange('discount_price')} placeholder="Ví dụ: 20" /></label>
                  <label>Giới tính<select value={form.gender} onChange={handleChange('gender')}><option value="nam">Nam</option><option value="nữ">Nữ</option><option value="unisex">Unisex</option></select></label>
                  <label>Danh mục<select value={form.id_category} onChange={handleChange('id_category')}><option value="">Chọn danh mục</option>{categoryOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                  <label>Thương hiệu<select value={form.id_brand} onChange={handleChange('id_brand')}><option value="">Chọn thương hiệu</option>{brandOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                  <label>Trạng thái<select value={form.status} onChange={handleChange('status')}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
                </div>

                <label className="admin-products-form__full">Mô tả<textarea value={form.description} onChange={handleChange('description')} rows={4} placeholder="Mô tả sản phẩm" /></label>

                <div className="admin-products-switches">
                  <label className="admin-products-switch"><input type="checkbox" checked={form.is_new} onChange={handleChange('is_new')} /><span>Sản phẩm mới</span></label>
                  <label className="admin-products-switch"><input type="checkbox" checked={form.is_best_seller} onChange={handleChange('is_best_seller')} /><span>Bán chạy</span></label>
                </div>

                <div className="admin-products-block">
                  <div className="admin-products-block__head">
                    <div>
                      <p className="eyebrow">Ảnh sản phẩm</p>
                      <h4>Chọn ảnh từ máy tính</h4>
                    </div>
                    <div className="admin-products-upload-actions">
                      <input ref={imageInputRef} type="file" accept="image/*" multiple onChange={handleImageFiles} hidden />
                      <button type="button" className="btn btn--secondary" onClick={() => imageInputRef.current?.click()} disabled={uploadingImages}>
                        {uploadingImages ? 'Đang tải ảnh...' : '+ Chọn ảnh'}
                      </button>
                    </div>
                  </div>
                  <div className="admin-products-image-note">Hỗ trợ JPG, PNG, WEBP, GIF. Ảnh đầu tiên sẽ là ảnh đại diện sản phẩm.</div>
                  {normalizeImages(form.images).length ? (
                    <div className="admin-products-image-grid">
                      {normalizeImages(form.images).map((item, index) => (
                        <figure key={`${item}-${index}`} className="admin-products-image-card">
                          <img src={item} alt={`Ảnh sản phẩm ${index + 1}`} />
                          <figcaption>{index === 0 ? 'Ảnh chính' : `Ảnh ${index + 1}`}</figcaption>
                          <button type="button" onClick={() => removeImageField(index)}>Xoá</button>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <div className="admin-products-upload-empty">Chưa có ảnh. Bấm “Chọn ảnh” để tải ảnh sản phẩm từ máy tính.</div>
                  )}
                </div>

                <div className="admin-products-block">
                  <div className="admin-products-block__head"><div><p className="eyebrow">Tồn kho theo size</p><h4>Quản lý size và số lượng</h4></div><button type="button" className="btn btn--secondary" onClick={addVariant}>+ Size</button></div>
                  <div className="admin-products-list-inputs">{(form.variants || []).map((variant, index) => (<div key={`variant-${index}`} className="admin-products-variant-row"><label>Size<select value={variant.size} onChange={handleVariantChange(index, 'size')}>{SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}</select></label><label>Màu<select value={variant.color} onChange={handleVariantChange(index, 'color')}>{COLOR_OPTIONS.map((color) => <option key={color} value={color}>{color}</option>)}</select></label><label>Số lượng tồn<input type="number" min="0" value={variant.stock} onChange={handleVariantChange(index, 'stock')} placeholder="0" /></label><label>SKU phụ<input value={variant.sku_suffix || ''} onChange={handleVariantChange(index, 'sku_suffix')} placeholder="VD: -M-Black" /></label><button type="button" className="admin-products-row-input__remove admin-products-variant-row__remove" onClick={() => removeVariant(index)}>Xoá</button></div>))}</div>
                </div>

                {message ? <div className="form-success">{message}</div> : null}
                {error ? <div className="form-error">{error}</div> : null}

                <div className="admin-products-form__actions">
                  <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Đang lưu...' : form.id ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm'}</button>
                  <button type="button" className="btn btn--secondary" onClick={resetForm}>Làm mới</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
