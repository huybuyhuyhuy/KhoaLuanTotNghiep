import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { getProducts } from '../services/productService';
import { getBanners } from '../services/bannerService';
import { t } from '../i18n';

const text = {
  bannerPrev: 'Banner truoc',
  viewBanner: 'Xem banner',
  viewProducts: 'Xem s\u1ea3n ph\u1ea9m',
  bannerNext: 'Banner sau',
  collection: 'Kh\u00e1m ph\u00e1 b\u1ed9 s\u01b0u t\u1eadp m\u1edbi',
  emptyBanner: 'Ch\u01b0a c\u00f3 banner n\u1ed5i b\u1eadt',
  featuredEyebrow: 'S\u1ea3n ph\u1ea9m n\u1ed5i b\u1eadt',
  featuredNav: '\u0110i\u1ec1u h\u01b0\u1edbng s\u1ea3n ph\u1ea9m n\u1ed5i b\u1eadt',
  featuredPage: 'Trang n\u1ed5i b\u1eadt',
  newEyebrow: 'S\u1ea3n ph\u1ea9m m\u1edbi',
  newTitle: 'S\u1ea3n ph\u1ea9m m\u1edbi nh\u1ea5t',
  newLoading: '\u0110ang t\u1ea3i s\u1ea3n ph\u1ea9m m\u1edbi...',
  noNewTitle: 'Ch\u01b0a c\u00f3 s\u1ea3n ph\u1ea9m m\u1edbi',
  noNewDesc: 'H\u1ec7 th\u1ed1ng ch\u01b0a c\u00f3 s\u1ea3n ph\u1ea9m m\u1edbi \u0111\u1ec3 hi\u1ec3n th\u1ecb.',
  newNav: '\u0110i\u1ec1u h\u01b0\u1edbng s\u1ea3n ph\u1ea9m m\u1edbi',
  newPage: 'Trang m\u1edbi',
  policyEyebrow: 'Ch\u00ednh s\u00e1ch & cam k\u1ebft',
  policyDesc: 'Nh\u1eefng cam k\u1ebft gi\u00fap b\u1ea1n y\u00ean t\u00e2m khi ch\u1ecdn mua t\u1ea1i BenFashion.',
};

const policies = [
  { title: '\u0110\u1ed5i tr\u1ea3 7 ng\u00e0y', desc: 'H\u1ed7 tr\u1ee3 \u0111\u1ed5i tr\u1ea3 nhanh ch\u00f3ng n\u1ebfu s\u1ea3n ph\u1ea9m ch\u01b0a ph\u00f9 h\u1ee3p.' },
  { title: 'Giao h\u00e0ng to\u00e0n qu\u1ed1c', desc: 'Giao \u0111\u1ebfn m\u1ecdi khu v\u1ef1c v\u1edbi th\u1eddi gian x\u1eed l\u00fd nhanh.' },
  { title: 'Ch\u1ea5t li\u1ec7u ch\u1ecdn l\u1ecdc', desc: '\u01afu ti\u00ean v\u1eadt li\u1ec7u b\u1ec1n \u0111\u1eb9p, tho\u1ea3i m\u00e1i khi m\u1eb7c.' },
  { title: 'T\u01b0 v\u1ea5n size t\u1eadn t\u00e2m', desc: 'H\u1ed7 tr\u1ee3 ch\u1ecdn size ph\u00f9 h\u1ee3p \u0111\u1ec3 b\u1ea1n t\u1ef1 tin h\u01a1n.' },
];

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

function normalizeImage(input) {
  if (!input) return '';
  if (typeof input === 'string') return input.trim();
  if (typeof input === 'object') return input.image_url || input.url || input.src || input.path || input.image || '';
  return '';
}

function resolveUrl(url) {
  const value = normalizeImage(url);
  if (!value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('data:') || value.startsWith('//')) return value;
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const origin = apiBase.replace(/\/api\/?$/, '');
  return value.startsWith('/') ? `${origin}${value}` : `${origin}/${value}`;
}

function getImage(product) {
  return resolveUrl(product?.image) || resolveUrl(product?.thumbnail) || resolveUrl(product?.main_image) || resolveUrl(product?.images?.[0]);
}

function unwrapList(response) {
  return response?.data?.items || response?.items || response?.data || [];
}

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newProducts, setNewProducts] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featuredPageIndex, setFeaturedPageIndex] = useState(0);
  const [newPageIndex, setNewPageIndex] = useState(0);
  const [bannerIndex, setBannerIndex] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchHomeData() {
      try {
        setLoading(true);
        const [featuredRes, newRes, bannerRes] = await Promise.all([
          getProducts({ page: 1, limit: 12, sort: 'best_seller' }),
          getProducts({ page: 1, limit: 16, sort: 'newest' }),
          getBanners({ position: 'hero' }).catch(() => null),
        ]);

        if (!active) return;
        const featuredItems = unwrapList(featuredRes);
        const newItems = unwrapList(newRes);
        const bannerItems = unwrapList(bannerRes);
        setFeaturedProducts(Array.isArray(featuredItems) ? featuredItems : []);
        setNewProducts(Array.isArray(newItems) ? newItems : []);
        setBanners(Array.isArray(bannerItems) ? bannerItems : []);
      } catch {
        if (active) {
          setFeaturedProducts([]);
          setNewProducts([]);
          setBanners([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchHomeData();
    return () => {
      active = false;
    };
  }, []);

  const featuredPages = useMemo(() => chunkArray(featuredProducts, 4), [featuredProducts]);
  const newPages = useMemo(() => chunkArray(newProducts, 4), [newProducts]);
  const currentNewPage = newPages[newPageIndex] || [];
  const heroProduct = featuredProducts[featuredPageIndex % Math.max(featuredProducts.length, 1)] || null;
  const supportingFeatured = featuredProducts.filter((product) => product?.id !== heroProduct?.id).slice(0, 4);
  const heroCards = [featuredProducts[0], featuredProducts[1], featuredProducts[2]].filter(Boolean);
  const activeBanner = banners[bannerIndex % Math.max(banners.length, 1)] || null;
  const fallbackBanner = heroProduct ? {
    id: `fallback-${heroProduct.id}`,
    title: heroProduct.name,
    image_url: getImage(heroProduct),
    link_url: `/products/${heroProduct.id}`,
  } : null;
  const visibleBanner = activeBanner || fallbackBanner;
  const bannerCards = (banners.length ? banners : heroCards).filter((item) => item?.id !== activeBanner?.id).slice(0, 3);

  useEffect(() => {
    if (featuredPages.length <= 1) return undefined;
    const timer = setInterval(() => {
      setFeaturedPageIndex((prev) => (prev + 1) % featuredPages.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [featuredPages.length]);

  useEffect(() => {
    if (newPages.length <= 1) return undefined;
    const timer = setInterval(() => {
      setNewPageIndex((prev) => (prev + 1) % newPages.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [newPages.length]);

  useEffect(() => {
    if (banners.length <= 1) return undefined;
    const timer = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % banners.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [banners.length]);

  useEffect(() => {
    if (featuredPageIndex >= featuredPages.length) setFeaturedPageIndex(0);
  }, [featuredPages.length, featuredPageIndex]);

  useEffect(() => {
    if (newPageIndex >= newPages.length) setNewPageIndex(0);
  }, [newPages.length, newPageIndex]);

  useEffect(() => {
    if (bannerIndex >= banners.length) setBannerIndex(0);
  }, [banners.length, bannerIndex]);

  return (
    <div className="home-page">
      <section className="home-hero home-hero--banner">
        <div className="container home-hero__wrap home-hero__wrap--banner">
          <div className="home-hero__banner-stack" style={{ width: '100%' }}>
            <div className="home-hero__banner-slider">
              {visibleBanner ? (
                <Link to={visibleBanner.link_url || '/products'} className="home-hero__feature-link" aria-label={visibleBanner.title || text.viewBanner}>
                  <div className="home-hero__feature-media" style={{ position: 'relative' }}>
                    <button type="button" className="home-hero__feature-arrow home-hero__feature-arrow--left" onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (banners.length) setBannerIndex((prev) => (prev - 1 + banners.length) % banners.length); }} aria-label={text.bannerPrev}>‹</button>
                    <img src={resolveUrl(visibleBanner.image_url)} alt={visibleBanner.title || 'Banner'} className="home-hero__feature-image" />
                    <div
                      className="home-hero__banner-overlay"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'flex-start',
                        gap: 16,
                        padding: 'clamp(28px, 6vw, 72px)',
                        background: 'linear-gradient(90deg, rgba(0,0,0,.72), rgba(0,0,0,.34) 50%, rgba(0,0,0,.08))',
                        color: '#fff',
                        textAlign: 'left',
                      }}
                    >
                      <p className="eyebrow" style={{ margin: 0, color: '#d9f99d' }}>BenFashion</p>
                      <h1 style={{ maxWidth: 720, margin: 0, color: '#fff', fontSize: 'clamp(30px, 5vw, 58px)', lineHeight: 1.08 }}>
                        {t('home_hero_title')}
                      </h1>
                      <p className="home-hero__desc" style={{ maxWidth: 640, margin: 0, color: 'rgba(255,255,255,.86)' }}>
                        {t('home_hero_desc')}
                      </p>
                      <div className="hero__actions" onClick={(event) => event.stopPropagation()}>
                        <Link className="btn btn--primary" to="/products">{t('btn_shop_now')}</Link>
                        <Link className="btn btn--secondary" to="/products">{text.viewProducts}</Link>
                      </div>
                    </div>
                    <button type="button" className="home-hero__feature-arrow home-hero__feature-arrow--right" onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (banners.length) setBannerIndex((prev) => (prev + 1) % banners.length); }} aria-label={text.bannerNext}>›</button>
                  </div>
                  <div className="home-hero__feature-caption">
                    <strong>{visibleBanner.title || text.collection}</strong>
                  </div>
                </Link>
              ) : (
                <div className="home-hero__feature-empty">{text.emptyBanner}</div>
              )}
            </div>

            <div className="home-hero__banner-cards">
              {bannerCards.map((banner) => (
                <Link key={banner.id} to={banner.link_url || '/products'} className="home-hero__mini-card">
                  <img src={resolveUrl(banner.image_url) || getImage(banner)} alt={banner.title || 'Banner'} />
                  <div>
                    <strong>{banner.title || banner.name || 'Banner'}</strong>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="home-hero-bottom-band" />

      <section className="container section home-section-gap" id="products-home">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{text.featuredEyebrow}</p>
            <h2>{t('section_featured')}</h2>
          </div>
        </div>

        {loading ? (
          <Loading label={t('product_featured_loading')} />
        ) : featuredProducts.length ? (
          <div className="featured-carousel">
            <div className="product-grid product-grid--home featured-carousel__grid">
              {supportingFeatured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {featuredPages.length > 1 ? (
              <div className="featured-carousel__dots" aria-label={text.featuredNav}>
                {featuredPages.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`featured-carousel__dot ${index === featuredPageIndex ? 'is-active' : ''}`}
                    onClick={() => setFeaturedPageIndex(index)}
                    aria-label={`${text.featuredPage} ${index + 1}`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="empty-state">
            <h3>{t('product_no_featured')}</h3>
            <p>{t('product_no_featured_desc')}</p>
          </div>
        )}
      </section>

      <section className="container section home-section-gap" id="new-products-home">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{text.newEyebrow}</p>
            <h2>{text.newTitle}</h2>
          </div>
        </div>

        {loading ? (
          <Loading label={text.newLoading} />
        ) : newProducts.length ? (
          <div className="product-grid product-grid--home">
            {currentNewPage.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>{text.noNewTitle}</h3>
            <p>{text.noNewDesc}</p>
          </div>
        )}

        {newPages.length > 1 ? (
          <div className="featured-carousel__dots" aria-label={text.newNav}>
            {newPages.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`featured-carousel__dot ${index === newPageIndex ? 'is-active' : ''}`}
                onClick={() => setNewPageIndex(index)}
                aria-label={`${text.newPage} ${index + 1}`}
              />
            ))}
          </div>
        ) : null}
      </section>

      <section className="container section policy-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{text.policyEyebrow}</p>
            <h2>{t('section_commitment')}</h2>
          </div>
          <p className="section-desc">{text.policyDesc}</p>
        </div>
        <div className="policy-grid">
          {policies.map((item) => (
            <article key={item.title} className="policy-card">
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
