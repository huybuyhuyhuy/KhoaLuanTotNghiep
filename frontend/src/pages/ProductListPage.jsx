import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { getProducts } from '../services/productService';
import { getCategories } from '../services/categoryService';
import { getBrands } from '../services/brandService';
import { t } from '../i18n';

function normalizeLabel(value) {
  return String(value || 'Khác').trim();
}

function getCategoryName(product) {
  return normalizeLabel(product?.category_name || product?.category?.name || product?.category_name_vi || product?.category || 'Khác');
}

function getBrandName(product) {
  return normalizeLabel(product?.brand_name || product?.brand?.name || product?.brand || 'Khác');
}

const PAGE_SIZE = 12;

export default function ProductListPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [priceRange, setPriceRange] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [showPriceFilter, setShowPriceFilter] = useState(false);
  const [showCategoryFilter, setShowCategoryFilter] = useState(true);
  const [showBrandFilter, setShowBrandFilter] = useState(true);
  const [sqlCategories, setSqlCategories] = useState([]);
  const [sqlBrands, setSqlBrands] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const syncProducts = () => {
      setRefreshTick((tick) => tick + 1);
    };
    window.addEventListener('hf-products-updated', syncProducts);
    window.addEventListener('storage', syncProducts);
    return () => {
      window.removeEventListener('hf-products-updated', syncProducts);
      window.removeEventListener('storage', syncProducts);
    };
  }, [refreshTick]);

  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      try {
        setLoading(true);
        setError('');
        const [productsRes, categoriesRes, brandsRes] = await Promise.all([
          getProducts({ page: 1, limit: 1000 }),
          getCategories(),
          getBrands(),
        ]);
        const items = productsRes?.data || productsRes?.items || [];
        if (!mounted) return;
        setProducts(items);
        setSqlCategories(Array.isArray(categoriesRes?.data || categoriesRes?.items || categoriesRes) ? (categoriesRes?.data || categoriesRes?.items || categoriesRes) : []);
        setSqlBrands(Array.isArray(brandsRes?.data || brandsRes?.items || brandsRes) ? (brandsRes?.data || brandsRes?.items || brandsRes) : []);
      } catch {
        if (mounted) setError('Không thể tải danh sách sản phẩm.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => { mounted = false; };
  }, []);

  const categories = useMemo(() => {
    const fromSql = sqlCategories.map((item) => ({ id: item.id, name: normalizeLabel(item.name || item.slug || 'Khác'), slug: item.slug || '' }));
    const fromProducts = products.map((product) => ({
      id: product?.category_id || product?.categoryId || product?.category?.id || '',
      name: getCategoryName(product),
      slug: product?.category_slug || product?.category?.slug || '',
    }));
    return Array.from(new Map([...fromSql, ...fromProducts].filter((item) => item.name && item.name !== 'Khác').map((item) => [item.slug || item.id || item.name, item])).values())
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [products, sqlCategories]);
  const brands = useMemo(() => {
    const fromSql = sqlBrands.map((item) => ({ id: item.id, name: normalizeLabel(item.name || item.slug || 'Khác'), slug: item.slug || '' }));
    const fromProducts = products.map((product) => ({
      id: product?.brand_id || product?.brandId || product?.brand?.id || '',
      name: getBrandName(product),
      slug: product?.brand_slug || product?.brand?.slug || '',
    }));
    return Array.from(new Map([...fromSql, ...fromProducts].filter((item) => item.name && item.name !== 'Khác').map((item) => [item.slug || item.id || item.name, item])).values())
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [products, sqlBrands]);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return products.filter((product) => {
      const categoryName = getCategoryName(product);
      const brandName = getBrandName(product);
      const categoryId = String(product?.category_id || product?.categoryId || product?.category?.id || '');
      const brandId = String(product?.brand_id || product?.brandId || product?.brand?.id || '');
      const categorySlug = String(product?.category_slug || product?.category?.slug || '');
      const brandSlug = String(product?.brand_slug || product?.brand?.slug || '');
      const matchesCategory = selectedCategory === 'all'
        || categoryName === selectedCategory
        || categorySlug === selectedCategory
        || categoryId === selectedCategory
        || (selectedCategory.startsWith('id:') && categoryId === selectedCategory.slice(3));
      const matchesBrand = selectedBrand === 'all'
        || brandName === selectedBrand
        || brandSlug === selectedBrand
        || brandId === selectedBrand
        || (selectedBrand.startsWith('id:') && brandId === selectedBrand.slice(3));
      const price = Number(product.sale_price || product.discount_price || product.price || 0);
      const matchesPrice = priceRange === 'all'
        || (priceRange === '100k-1m' && price >= 100000 && price < 1000000)
        || (priceRange === '1m-3m' && price >= 1000000 && price < 3000000)
        || (priceRange === '3m-10m' && price >= 3000000 && price <= 10000000);
      const matchesKeyword = !keyword
        || `${product.name || ''} ${brandName} ${categoryName}`.toLowerCase().includes(keyword);
      return matchesCategory && matchesBrand && matchesPrice && matchesKeyword;
    });
  }, [products, search, selectedCategory, selectedBrand, priceRange]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => filteredProducts.slice((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE), [filteredProducts, safeCurrentPage]);

  useEffect(() => { setCurrentPage(1); }, [search, selectedCategory, selectedBrand, priceRange]);
  useEffect(() => { if (safeCurrentPage !== currentPage) setCurrentPage(safeCurrentPage); }, [safeCurrentPage, currentPage]);

  const clearAllFilters = () => { setSelectedCategory('all'); setSelectedBrand('all'); };

  const content = useMemo(() => {
    if (loading) return <Loading label={t('product_loading')} />;
    if (error) return <div className="empty-state"><h3>{error}</h3></div>;
    if (!paginatedProducts.length) return <div className="empty-state"><h3>{t('product_no_items')}</h3></div>;

    return (
      <>
        <div className="product-grid">
          {paginatedProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
        {totalPages > 1 ? (
          <div className="product-pagination">
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safeCurrentPage === 1}>Trước</button>
            <div className="product-pagination__pages">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button key={page} type="button" className={`product-pagination__page ${page === safeCurrentPage ? 'is-active' : ''}`} onClick={() => setCurrentPage(page)}>{page}</button>
              ))}
            </div>
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safeCurrentPage === totalPages}>Sau</button>
          </div>
        ) : null}
      </>
    );
  }, [loading, error, paginatedProducts, totalPages, safeCurrentPage]);

  return (
    <div className="container section">
      <div className="product-list-layout">
        <aside className="product-list-sidebar">
          <div className="product-list-filter-card">
            <div className="product-list-filter-card__header">
              <p className="eyebrow">Bộ lọc</p>
              <h2>Danh mục</h2>
            </div>

            <label className="product-list-search">
              <span>Tìm kiếm</span>
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên, hãng..." />
            </label>

            <div className="product-list-filter-block">
              <button type="button" className="product-list-filter-block__toggle" onClick={clearAllFilters}>
                <span className="product-list-filter-block__toggle-icon" aria-hidden="true">◎</span>
                <span>Tất cả</span>
              </button>
            </div>

            <div className="product-list-filter-block">
              <button type="button" className="product-list-filter-block__toggle" onClick={() => setShowCategoryFilter((v) => !v)} aria-expanded={showCategoryFilter}>
                <span className="product-list-filter-block__toggle-icon" aria-hidden="true">◎</span>
                <span>Loại</span>
              </button>
              {showCategoryFilter ? (
                <div className="product-list-categories">
                  {categories.map((category) => <button key={category.id || category.slug || category.name} type="button" className={`product-list-category-btn ${selectedCategory === (category.slug || String(category.id || '')) || selectedCategory === category.name ? 'is-active' : ''}`} onClick={() => setSelectedCategory(category.slug || String(category.id || category.name))}>{category.name}</button>)}
                </div>
              ) : null}
            </div>

            <div className="product-list-filter-block">
              <button type="button" className="product-list-filter-block__toggle" onClick={() => setShowBrandFilter((v) => !v)} aria-expanded={showBrandFilter}>
                <span className="product-list-filter-block__toggle-icon" aria-hidden="true">◎</span>
                <span>Hãng</span>
              </button>
              {showBrandFilter ? (
                <div className="product-list-categories">
                  {brands.map((brand) => <button key={brand.id || brand.slug || brand.name} type="button" className={`product-list-category-btn ${selectedBrand === (brand.slug || String(brand.id || '')) || selectedBrand === brand.name ? 'is-active' : ''}`} onClick={() => setSelectedBrand(brand.slug || String(brand.id || brand.name))}>{brand.name}</button>)}
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        <main className="product-list-content">
          <div className="product-list-head-row">
            <div className="page-header">
              <p className="eyebrow">BenFashion</p>
              <h1>{t('product_list_title')}</h1>
              <p className="page-subtitle">{t('product_list_desc')}</p>
            </div>

            <div className="product-price-filter-wrap">
              <button type="button" className={`product-price-filter-toggle ${showPriceFilter ? 'is-open' : ''}`} onClick={() => setShowPriceFilter((v) => !v)} aria-expanded={showPriceFilter}>
                <span className="product-price-filter-toggle__icon" aria-hidden="true">◎</span>
                <span className="product-price-filter-toggle__text">Lọc giá</span>
              </button>

              {showPriceFilter ? (
                <div className="product-price-filter-card">
                  <p className="product-list-filter-block__title">Lọc giá</p>
                  <div className="product-price-filter-options">
                    <button type="button" className={`product-price-filter-btn ${priceRange === 'all' ? 'is-active' : ''}`} onClick={() => setPriceRange('all')}>Tất cả</button>
                    <button type="button" className={`product-price-filter-btn ${priceRange === '100k-1m' ? 'is-active' : ''}`} onClick={() => setPriceRange('100k-1m')}>100k - 1tr</button>
                    <button type="button" className={`product-price-filter-btn ${priceRange === '1m-3m' ? 'is-active' : ''}`} onClick={() => setPriceRange('1m-3m')}>1tr - 3tr</button>
                    <button type="button" className={`product-price-filter-btn ${priceRange === '3m-10m' ? 'is-active' : ''}`} onClick={() => setPriceRange('3m-10m')}>3tr - 10tr</button>
                  </div>
                  <div className="product-price-filter-note">Áp dụng cùng lúc với danh mục và tìm kiếm.</div>
                </div>
              ) : null}
            </div>
          </div>

          {content}
        </main>
      </div>
    </div>
  );
}
