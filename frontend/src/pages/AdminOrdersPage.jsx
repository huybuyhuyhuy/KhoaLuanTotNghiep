import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOrders, updateOrderStatus, getOrderStatusLabel, getOrderStatusTone } from '../services/orderService';

const PAGE_SIZE = 8;
const STATUS_FILTERS = ['all', 'Pending', 'Confirmed', 'Shipping', 'Completed', 'Cancelled'];
const STATUS_ACTIONS = ['Confirmed', 'Shipping', 'Completed', 'Cancelled'];

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const data = await getOrders({ page: currentPage, pageSize: PAGE_SIZE, search });
      const items = data?.data || data?.items || data || [];
      setOrders(Array.isArray(items) ? items : []);
    } catch (err) {
      setOrders([]);
      setError(err?.response?.data?.message || 'Không thể tải đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [currentPage, search]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((item) => {
      const matchesSearch = !q || [item.order_code, item.status, item.phone, item.customer_name, item.customer_email]
        .some((v) => String(v || '').toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter || (statusFilter === 'Pending' && item.status === 'Waiting');
      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const updateLocalStatus = (id, status) => {
    setOrders((prev) => prev.map((order) => (order.id === id ? { ...order, status } : order)));
  };

  const handleStatus = async (id, status) => {
    try {
      await updateOrderStatus(id, { status });
      updateLocalStatus(id, status);
      setMessage('Đã cập nhật trạng thái đơn hàng');
      window.dispatchEvent(new Event('hf-orders-updated'));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể cập nhật trạng thái');
    }
  };

  const statusSummary = useMemo(() => STATUS_FILTERS.filter((s) => s !== 'all').map((status) => ({
    status,
    label: getOrderStatusLabel(status),
    count: orders.filter((order) => order.status === status).length,
  })), [orders]);

  return (
    <div className="admin-orders-page">
      <section className="page-header">
        <p className="eyebrow">Quản lý đơn hàng</p>
        <h1>Đơn hàng</h1>
        <p className="page-subtitle">Quy trình xử lý đơn hàng giống cửa hàng thật: chờ duyệt, xác nhận, giao hàng, hoàn tất hoặc huỷ.</p>
        {message ? <div className="form-success">{message}</div> : null}
        {error ? <div className="form-error">{error}</div> : null}
      </section>

      <section className="admin-stats admin-stats--dashboard" style={{ marginBottom: '18px' }}>
        {statusSummary.map((item) => (
          <div key={item.status} className="admin-stat-card">
            <span className="admin-stat-card__label">{item.label}</span>
            <strong>{loading ? '…' : item.count}</strong>
            <p>Đơn đang ở trạng thái này</p>
          </div>
        ))}
      </section>

      <section className="admin-card admin-orders-card">
        <div className="admin-card__head">
          <div>
            <p className="eyebrow">Danh sách</p>
            <h2>Tất cả đơn hàng</h2>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <input className="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo mã đơn, tên, email, SĐT..." />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="admin-search"
              style={{
                minWidth: '220px',
                background: '#ffffff',
                color: '#111827',
                border: '1px solid rgba(15,23,42,.16)',
                boxShadow: '0 10px 24px rgba(15,23,42,.08)',
                fontWeight: 600,
                appearance: 'auto',
                WebkitAppearance: 'menulist',
                MozAppearance: 'menulist',
              }}
            >
              <option value="all" style={{ color: '#111827', background: '#ffffff' }}>Tất cả trạng thái</option>
              {STATUS_FILTERS.filter((s) => s !== 'all').map((s) => (
                <option key={s} value={s} style={{ color: '#111827', background: '#ffffff' }}>
                  {getOrderStatusLabel(s)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Đang tải đơn hàng...</div>
        ) : paginated.length ? (
          <div className="admin-orders-list">
            {paginated.map((order) => (
              <article key={order.id} className="admin-orders-item">
                <div className="admin-orders-item__top">
                  <div>
                    <p className="admin-orders-item__code">{order.order_code || `#${order.id}`}</p>
                    <h3>{order.customer_name || order.full_name || order.customer?.full_name || order.customer?.name || `Khách #${order.id_customer}`}</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', opacity: 0.75 }}>{order.customer_email || order.email || '—'}</p>
                  </div>
                  <strong className="admin-orders-item__price">{formatPrice(order.total_amount)}đ</strong>
                </div>
                <div className="admin-orders-item__meta">
                  <span className={`status-pill status-pill--${getOrderStatusTone(order.status)}`}>{getOrderStatusLabel(order.status)}</span>
                  <span>SĐT: {order.phone || '—'}</span>
                  <span>Ngày: {formatDate(order.created_at || order.createdAt)}</span>
                  {order.note ? <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Ghi chú: {order.note}</span> : null}
                  <Link to={`/admin/orders/${order.id}`}>Xem chi tiết</Link>
                </div>
                <div className="admin-orders-item__bottom">
                  <div className="admin-orders-status">
                    {STATUS_ACTIONS.map((s) => {
                      const currentStatus = order.status === 'Waiting' ? 'Pending' : order.status;
                      const disabled = currentStatus === 'Cancelled' || currentStatus === 'Completed' || (s === 'Shipping' && currentStatus !== 'Confirmed') || (s === 'Completed' && currentStatus !== 'Shipping') || (s === 'Confirmed' && currentStatus !== 'Pending');
                      return (
                        <button
                          key={s}
                          type="button"
                          className={`admin-orders-status__btn ${order.status === s ? 'is-active' : ''}`}
                          onClick={() => handleStatus(order.id, s)}
                          disabled={disabled}
                          title={disabled ? 'Không thể đổi sang trạng thái này ở bước hiện tại' : getOrderStatusLabel(s)}
                        >
                          {getOrderStatusLabel(s)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">Chưa có đơn hàng.</div>
        )}

        {totalPages > 1 ? (
          <div className="product-pagination">
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>Trước</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => <button key={p} type="button" className={`product-pagination__page ${currentPage === p ? 'is-active' : ''}`} onClick={() => setCurrentPage(p)}>{p}</button>)}
            <button type="button" className="product-pagination__btn" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Sau</button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
