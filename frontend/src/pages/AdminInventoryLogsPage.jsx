import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInventoryLogs } from '../services/adminService';

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

const typeOptions = [
  { value: '', label: 'Tất cả' },
  { value: 'increase', label: 'Tăng tồn' },
  { value: 'decrease', label: 'Giảm tồn' },
  { value: 'import', label: 'Nhập hàng' },
  { value: 'order', label: 'Đơn hàng' },
];

export default function AdminInventoryLogsPage() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const result = await getInventoryLogs({ search, type });
      setLogs(result?.data || result || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải lịch sử tồn kho');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [search, type]);

  const summary = useMemo(() => ({
    total: logs.length,
    increase: logs.filter((item) => Number(item.changeQty) > 0).length,
    decrease: logs.filter((item) => Number(item.changeQty) < 0).length,
  }), [logs]);

  return (
    <div className="admin-page admin-inventory-page">
      <section className="admin-dashboard-hero" style={{ marginBottom: 18 }}>
        <div className="admin-dashboard-hero__content">
          <p className="eyebrow">Quản lý kho</p>
          <h1>Lịch sử tồn kho</h1>
          <p>Theo dõi sản phẩm nào tăng/giảm tồn, lý do phát sinh, mã phiếu nhập hoặc mã đơn hàng liên quan.</p>
        </div>
        <div className="admin-dashboard-hero__actions">
          <Link className="btn btn--primary" to="/admin/imports">Nhập hàng</Link>
          <Link className="btn btn--secondary" to="/admin/products">Sản phẩm</Link>
        </div>
      </section>

      <section className="admin-stats admin-stats--dashboard" style={{ marginBottom: 18 }}>
        <div className="admin-stat-card dashboard-stat-card dashboard-stat-card--blue"><span className="admin-stat-card__label">Tổng log</span><strong>{formatNumber(summary.total)}</strong><p>Hoạt động kho gần nhất</p></div>
        <div className="admin-stat-card dashboard-stat-card dashboard-stat-card--green"><span className="admin-stat-card__label">Tăng tồn</span><strong>{formatNumber(summary.increase)}</strong><p>Nhập hàng hoặc hoàn tồn</p></div>
        <div className="admin-stat-card dashboard-stat-card dashboard-stat-card--gold"><span className="admin-stat-card__label">Giảm tồn</span><strong>{formatNumber(summary.decrease)}</strong><p>Đặt hàng phát sinh</p></div>
      </section>

      <section className="admin-panel admin-panel--glass dashboard-panel">
        <div className="admin-panel__head">
          <div>
            <h3>Dòng lịch sử kho</h3>
            <span>Dữ liệu lấy từ bảng inventory_logs</span>
          </div>
        </div>

        <div className="admin-products-toolbar" style={{ marginBottom: 16 }}>
          <input className="admin-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sản phẩm, màu, size, mã đơn, mã phiếu..." />
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {typeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>

        {error ? <div className="form-error">{error}</div> : null}
        {loading ? <div className="empty-state">Đang tải lịch sử tồn kho...</div> : logs.length ? (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Sản phẩm</th>
                  <th>Biến thể</th>
                  <th>Thay đổi</th>
                  <th>Lý do</th>
                  <th>Tham chiếu</th>
                  <th>Người tạo</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateTime(item.createdAt)}</td>
                    <td>{item.productName || `#${item.productId}`}</td>
                    <td>{item.size || '—'} / {item.color || '—'}</td>
                    <td>
                      <span className={Number(item.changeQty) >= 0 ? 'inventory-badge inventory-badge--up' : 'inventory-badge inventory-badge--down'}>
                        {Number(item.changeQty) >= 0 ? '+' : ''}{formatNumber(item.changeQty)}
                      </span>
                    </td>
                    <td>{item.reasonLabel}</td>
                    <td>{item.referenceCode || `${item.referenceType || '—'} #${item.referenceId || '—'}`}</td>
                    <td>{item.createdByName || 'Hệ thống'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state">Chưa có lịch sử tồn kho phù hợp.</div>}
      </section>
    </div>
  );
}
