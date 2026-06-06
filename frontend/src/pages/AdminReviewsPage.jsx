import { useEffect, useMemo, useState } from 'react';
import { getAdminReviews, updateAdminReview } from '../services/productService';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('vi-VN');
}

function Stars({ rating }) {
  return <span style={{ color: '#f6c453' }}>{'★'.repeat(Number(rating || 0))}{'☆'.repeat(5 - Number(rating || 0))}</span>;
}

export default function AdminReviewsPage() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ total: 0, averageRating: 0, counts: {} });
  const [filters, setFilters] = useState({ search: '', rating: '' });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});

  const loadReviews = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await getAdminReviews({ search: filters.search, rating: filters.rating });
      const data = response?.data || response || {};
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      setStats(data.stats || { total: 0, averageRating: 0, counts: {} });
      setReplyDrafts(Object.fromEntries(list.map((item) => [item.id, item.admin_reply || ''])));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách đánh giá');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadReviews(); }, []);

  const filteredLabel = useMemo(() => `${items.length}/${stats.total || 0} đánh giá`, [items.length, stats.total]);

  const submitModeration = async (review, nextStatus = review.review_status) => {
    try {
      await updateAdminReview(review.id, {
        review_status: nextStatus,
        admin_reply: replyDrafts[review.id] || '',
      });
      setMessage('Đã cập nhật đánh giá');
      await loadReviews();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể cập nhật đánh giá');
    }
  };

  return (
    <div className="admin-reviews-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý đánh giá</p>
        <h1>Đánh giá sản phẩm</h1>
        <p className="page-subtitle">Ẩn đánh giá vi phạm, khôi phục đánh giá hợp lệ và phản hồi khách hàng.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Thống kê</p>
            <h2>{Number(stats.averageRating || 0).toFixed(1)}/5 · {filteredLabel}</h2>
          </div>
          <div className="admin-review-filters">
            <input value={filters.search} onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))} placeholder="Tìm sản phẩm, khách hàng, nội dung..." />
            <select value={filters.rating} onChange={(e) => setFilters((prev) => ({ ...prev, rating: e.target.value }))}>
              <option value="">Tất cả sao</option>
              {[5, 4, 3, 2, 1].map((star) => <option key={star} value={star}>{star} sao</option>)}
            </select>
            <button type="button" className="btn btn--primary" onClick={loadReviews}>Lọc</button>
          </div>
        </div>
        <div className="product-reviews__filters">
          {[5, 4, 3, 2, 1].map((star) => <span key={star}>{star} sao: {stats.counts?.[star] || 0}</span>)}
        </div>
      </section>

      {loading ? <div className="empty-state">Đang tải đánh giá...</div> : items.length ? (
        <section className="admin-reviews-page">
          {items.map((review) => (
            <article key={review.id} className="admin-review-card">
              <div className="admin-review-card__meta">
                <strong>{review.product_name}</strong>
                <span>{review.customer_name}</span>
                <Stars rating={review.rating} />
                <span>{formatDate(review.created_at)}</span>
                <span className="profile-badge">{review.review_status === 'hidden' ? 'Đã ẩn' : 'Đang hiện'}</span>
              </div>
              {review.title ? <h3 style={{ margin: '2px 0 0', fontSize: '16px' }}>{review.title}</h3> : null}
              <p style={{ margin: 0, color: 'rgba(255,255,255,.78)' }}>{review.content || 'Không có nội dung'}</p>
              {Array.isArray(review.images) && review.images.length ? (
                <div className="product-review-card__images">
                  {review.images.map((image) => <img key={image.image_id || image.image_url} src={image.image_url} alt="Ảnh đánh giá" />)}
                </div>
              ) : null}
              <textarea value={replyDrafts[review.id] || ''} onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [review.id]: e.target.value }))} placeholder="Phản hồi của shop..." rows={3} />
              <div className="admin-review-card__actions">
                <button type="button" className="btn btn--primary" onClick={() => submitModeration(review)}>Lưu phản hồi</button>
                {review.review_status === 'hidden'
                  ? <button type="button" className="btn btn--secondary" onClick={() => submitModeration(review, 'visible')}>Khôi phục</button>
                  : <button type="button" className="btn btn--danger" onClick={() => submitModeration(review, 'hidden')}>Ẩn đánh giá</button>}
              </div>
            </article>
          ))}
        </section>
      ) : <div className="empty-state">Chưa có đánh giá phù hợp.</div>}
    </div>
  );
}
