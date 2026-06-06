import { useEffect, useMemo, useState } from 'react';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { getProducts } from '../services/productService';

function getDiscountPercent(product) {
  const base = Number(product?.price || 0);
  const sale = Number(product?.sale_price || product?.discount_price || 0);
  if (!base || !sale || sale >= base) return 0;
  return Math.round(((base - sale) / base) * 100);
}

export default function SalePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const response = await getProducts({ page: 1, limit: 1000 });
        const items = response?.data || response?.items || [];
        if (active) setProducts(Array.isArray(items) ? items : []);
      } catch {
        if (active) setError('Không thể tải danh sách sản phẩm giảm giá.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const saleProducts = useMemo(() => products
    .filter((product) => getDiscountPercent(product) > 0)
    .sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a)), [products]);

  return (
    <div className="container section sale-page">
      <section className="page-header sale-page__hero">
        <p className="eyebrow">BenFashion Sale</p>
        <h1>Giảm giá</h1>
        <p className="page-subtitle">Các sản phẩm đang có giá ưu đãi, hiển thị đúng phần trăm giảm từ giá bán.</p>
      </section>

      {loading ? (
        <Loading label="Đang tải sản phẩm giảm giá..." />
      ) : error ? (
        <div className="empty-state"><h3>{error}</h3></div>
      ) : saleProducts.length ? (
        <div className="product-grid">
          {saleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      ) : (
        <div className="empty-state">
          <h3>Chưa có sản phẩm giảm giá</h3>
          <p>Khi admin nhập phần trăm giảm giá cho sản phẩm, sản phẩm sẽ tự xuất hiện ở đây.</p>
        </div>
      )}
    </div>
  );
}
