import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AuthPromptModal from '../components/AuthPromptModal';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { getProductById, getProductReviews } from '../services/productService';
import { getCart, saveCart } from '../utils/cartStorage';
import { t } from '../i18n';

function normalizeImage(input) {
  if (!input) return '';
  if (typeof input === 'string') return input.trim();
  if (typeof input === 'object') {
    return input.image_url || input.url || input.src || input.path || input.image || '';
  }
  return '';
}

function getProductImages(product) {
  const candidates = [
    normalizeImage(product?.image),
    normalizeImage(product?.thumbnail),
    normalizeImage(product?.main_image),
    ...(Array.isArray(product?.images) ? product.images.map(normalizeImage) : []),
  ].filter(Boolean);
  return Array.from(new Set(candidates));
}

function getStock(product) {
  return product?.variants?.reduce((sum, item) => sum + Number(item.stock || 0), 0) || 0;
}

export default function ProductDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authPromptText, setAuthPromptText] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState({ total: 0, averageRating: 0, counts: {} });

  useEffect(() => {
    try {
      const token = sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
      const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
      const role = user?.role || sessionStorage.getItem('role') || localStorage.getItem('role') || '';
      setIsAuthenticated(Boolean(token && role === 'customer'));
      setIsAdmin(role === 'admin');
    } catch {
      setIsAuthenticated(false);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    if (!product || !isAuthenticated) return undefined;
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
      const userId = user?.id || user?.id_customer || user?.customer_id;
      const key = userId ? `customer_${userId}` : 'guest';
      const wishlist = JSON.parse(localStorage.getItem(`hf_wishlist_${key}`) || '[]');
      setIsWishlisted(wishlist.some((item) => item.id === product.id));
    } catch {
      setIsWishlisted(false);
    }
  }, [product, isAuthenticated]);

  useEffect(() => {
    let active = true;
    async function fetchDetail() {
      try {
        setLoading(true);
        setError('');
        const [productResponse, reviewResponse] = await Promise.all([
          getProductById(id),
          getProductReviews(id).catch(() => null),
        ]);
        const data = productResponse?.data || productResponse;
        const reviewData = reviewResponse?.data || reviewResponse || {};
        if (!active) return;
        setProduct(data);
        setReviews(Array.isArray(reviewData?.items) ? reviewData.items : []);
        setReviewSummary({
          total: Number(reviewData?.total || 0),
          averageRating: Number(reviewData?.averageRating || 0),
          counts: reviewData?.counts || {},
        });
        const images = getProductImages(data);
        setActiveImage(images[0] || '');
        const firstAvailable = (data?.variants || []).find((variant) => Number(variant.stock || 0) > 0) || data?.variants?.[0] || null;
        setSelectedSize(firstAvailable?.size || '');
        setSelectedColor(firstAvailable?.color || '');
      } catch {
        if (active) setError('Không thể tải chi tiết sản phẩm.');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchDetail();
    return () => { active = false; };
  }, [id]);

  const relatedProducts = useMemo(() => product?.related || [], [product]);
  const galleryImages = useMemo(() => getProductImages(product), [product]);
  const mainImage = activeImage || galleryImages[0] || '';
  const price = Math.ceil(Number(product?.discount_price || product?.price || 0) / 1000) * 1000;
  const oldPrice = Math.ceil(Number(product?.price || 0) / 1000) * 1000;
  const stock = getStock(product);
  const variants = useMemo(() => Array.isArray(product?.variants) ? product.variants : [], [product]);
  const sizes = useMemo(() => Array.from(new Set(variants.map((variant) => variant.size).filter(Boolean))), [variants]);
  const colors = useMemo(() => Array.from(new Set(variants.map((variant) => variant.color).filter(Boolean))), [variants]);
  const selectedVariant = useMemo(
    () => variants.find((variant) => String(variant.size) === String(selectedSize) && String(variant.color) === String(selectedColor)) || null,
    [variants, selectedSize, selectedColor]
  );
  const selectedStock = Number(selectedVariant?.stock || 0);
  const isSelectedCombinationOutOfStock = Boolean(selectedSize && selectedColor && !selectedVariant);
  const isSelectionPartial = Boolean((selectedSize && !selectedColor) || (!selectedSize && selectedColor));

  const reviewAverage = Number(reviewSummary.averageRating || 0);
  const reviewCount = Number(reviewSummary.total || reviews.length || 0);

  const openAuthPrompt = (text) => {
    setAuthPromptText(text);
    setAuthPromptOpen(true);
  };

  const handleAddToCart = () => {
    if (!isAuthenticated) {
      openAuthPrompt('Vui lòng đăng nhập để tiếp tục.');
      return;
    }
    if (!product || !selectedVariant || selectedStock <= 0) return;
    const cart = getCart();
    const existing = cart.find((item) => String(item.variant_id || item.variantId || '') === String(selectedVariant.id || ''));
    const item = {
      id: product.id,
      product_id: product.id,
      variant_id: selectedVariant.id,
      variantId: selectedVariant.id,
      name: product.name,
      price,
      image: mainImage,
      brand_name: product.brand_name,
      quantity: 1,
      stock: selectedStock,
      size: selectedVariant.size,
      color: selectedVariant.color,
    };

    if (existing) {
      existing.quantity = Math.min(Number(existing.quantity || 0) + 1, selectedStock || stock);
      existing.price = item.price;
      existing.image = item.image;
      existing.stock = item.stock;
      existing.size = item.size;
    } else {
      cart.push(item);
    }

    saveCart(cart);
    window.location.href = '/cart';
  };

  const toggleWishlist = () => {
    if (!isAuthenticated) {
      openAuthPrompt('Vui lòng đăng nhập để tiếp tục.');
      return;
    }
    if (!product) return;
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
      const userId = user?.id || user?.id_customer || user?.customer_id;
      const key = userId ? `customer_${userId}` : 'guest';
      const wishlist = JSON.parse(localStorage.getItem(`hf_wishlist_${key}`) || '[]');
      const next = isWishlisted
        ? wishlist.filter((item) => item.id !== product.id)
        : [...wishlist, { id: product.id, name: product.name, price, image: mainImage }];
      localStorage.setItem(`hf_wishlist_${key}`, JSON.stringify(next));
      window.dispatchEvent(new Event('hf-wishlist-updated'));
      setIsWishlisted(!isWishlisted);
    } catch {
      // ignore
    }
  };

  if (loading) return <div className="container section"><Loading label={t('product_detail_loading')} /></div>;
  if (error) return <div className="container section"><div className="empty-state"><h3>{error}</h3></div></div>;
  if (!product) return <div className="container section"><div className="empty-state"><h3>{t('product_not_found')}</h3></div></div>;

  return (
    <div className="container section">
      <div className="product-detail">
        <div className="product-detail__gallery">
          <div className="product-detail__main-image-wrap">
            {mainImage ? (
              <img src={mainImage} alt={product.name} className="product-detail__main-image" />
            ) : (
              <div className="product-detail__empty-image">Không có ảnh sản phẩm</div>
            )}
          </div>

          {galleryImages.length > 1 ? (
            <div className="product-detail__thumbs">
              {galleryImages.map((img, index) => (
                <button
                  key={`${img}-${index}`}
                  type="button"
                  className={`product-detail__thumb ${img === mainImage ? 'is-active' : ''}`}
                  onClick={() => setActiveImage(img)}
                >
                  <img src={img} alt={`${product.name} ${index + 1}`} />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="product-detail__info">
          <p className="eyebrow">{product.brand_name}</p>
          <h1 className="product-detail__title">{product.name}</h1>
          <p className="product-detail__desc">{product.description}</p>

          <div className="product-detail__price-box">
            <span className="product-detail__price">{price.toLocaleString('vi-VN')}đ</span>
            {product.discount_price ? <span className="product-detail__old-price">{oldPrice.toLocaleString('vi-VN')}đ</span> : null}
          </div>

          <div className="product-detail__meta-grid">
            <div className="product-detail__meta-item">
              <span className="product-detail__meta-label">Tồn kho</span>
              <strong>{stock}</strong>
            </div>
            <div className="product-detail__meta-item">
              <span className="product-detail__meta-label">Chất liệu</span>
              <strong>{product.material || '—'}</strong>
            </div>
            <div className="product-detail__meta-item">
              <span className="product-detail__meta-label">Danh mục</span>
              <strong>{product.category_name || 'Đang cập nhật'}</strong>
            </div>
          </div>

          <div className="product-detail__buy-box">
            {variants.length > 0 ? (
              <>
                <div className="product-detail__sizes">
                  <span className="product-detail__meta-label">Size</span>
                  <div className="product-detail__size-list">
                    {sizes.map((size) => {
                      const hasAnyStock = variants.some((variant) => String(variant.size) === String(size) && Number(variant.stock || 0) > 0);
                      return (
                        <button key={size} type="button" className={`product-detail__size-btn ${String(selectedSize) === String(size) ? 'is-active' : ''}`} onClick={() => setSelectedSize(size)} disabled={!hasAnyStock}>
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="product-detail__sizes">
                  <span className="product-detail__meta-label">Màu sắc</span>
                  <div className="product-detail__size-list">
                    {colors.map((color) => {
                      const hasAnyStock = variants.some((variant) => String(variant.color) === String(color) && Number(variant.stock || 0) > 0);
                      return (
                        <button key={color} type="button" className={`product-detail__size-btn ${String(selectedColor) === String(color) ? 'is-active' : ''}`} onClick={() => setSelectedColor(color)} disabled={!hasAnyStock} title={color}>
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            <div className="product-detail__stock-line">
              {selectedVariant && selectedStock > 0
                ? `Còn lại ${selectedStock} sản phẩm`
                : selectedVariant && selectedStock <= 0
                  ? 'Phiên bản này đã hết hàng'
                  : isSelectedCombinationOutOfStock
                    ? 'Phiên bản này đã hết hàng'
                    : isSelectionPartial
                      ? 'Vui lòng chọn đủ size và màu'
                      : 'Vui lòng chọn size và màu'}
            </div>

            {!isAdmin ? (
              <div className="product-detail__actions">
                <button type="button" className="product-detail__btn product-detail__btn--ghost" onClick={handleAddToCart} disabled={!selectedVariant || selectedStock <= 0}>
                  Thêm giỏ hàng
                </button>
                <button type="button" className={`product-detail__btn product-detail__btn--icon ${isWishlisted ? 'is-wishlisted' : ''}`} onClick={toggleWishlist} aria-label="Yêu thích">
                  {isWishlisted ? '♥' : '♡'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <AuthPromptModal
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        onLogin={() => { setAuthPromptOpen(false); navigate('/login'); }}
        message={authPromptText || 'Vui lòng đăng nhập để tiếp tục.'}
      />

      <section className="product-reviews">
        <div className="product-reviews__head">
          <div>
            <p className="eyebrow">Bình luận & đánh giá</p>
            <h2>Đánh giá của khách hàng</h2>
          </div>
          <div className="product-reviews__summary">
            <strong>{reviewAverage ? reviewAverage.toFixed(1) : '0.0'}</strong>
            <div className="product-reviews__stars" aria-label={`${reviewAverage}/5 sao`}>
              {Array.from({ length: 5 }, (_, index) => (
                <span key={index} className={index < Math.round(reviewAverage) ? 'is-filled' : ''}>★</span>
              ))}
            </div>
            <span>{reviewCount} đánh giá</span>
          </div>
        </div>

        <div className="product-reviews__list">
          {reviews.length ? reviews.map((review) => (
            <article key={review.id} className="product-review-card">
              <div className="product-review-card__avatar">{(review.customer_name || 'K').slice(0, 1).toUpperCase()}</div>
              <div className="product-review-card__body">
                <div className="product-review-card__top">
                  <div>
                    <strong>{review.customer_name || 'Khách hàng'}</strong>
                    <span>{review.created_at ? new Date(review.created_at).toLocaleDateString('vi-VN') : ''}</span>
                  </div>
                  <div className="product-reviews__stars" aria-label={`${review.rating}/5 sao`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <span key={index} className={index < Number(review.rating || 0) ? 'is-filled' : ''}>★</span>
                    ))}
                  </div>
                </div>
                {review.title ? <h3 style={{ margin: '6px 0 0', fontSize: '16px' }}>{review.title}</h3> : null}
                <p>{review.content || 'Khách hàng đã đánh giá sản phẩm này.'}</p>
                {review.admin_reply ? <div className="product-review-card__reply"><strong>Shop:</strong> {review.admin_reply}</div> : null}
              </div>
            </article>
          )) : (
            <div className="empty-state">
              <h3>Chưa có đánh giá</h3>
              <p>Sản phẩm này chưa có bình luận từ khách hàng.</p>
            </div>
          )}
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="section">
          <h2>Sản phẩm liên quan</h2>
          <div className="product-grid">
            {relatedProducts.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
