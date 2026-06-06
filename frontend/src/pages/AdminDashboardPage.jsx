import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardStats, resetShoppingData } from '../services/adminService';

const emptyDashboard = {
  overview: { totalRevenue: 0, totalOrders: 0, totalCustomers: 0, totalProducts: 0 },
  today: { revenue: 0, orders: 0, customers: 0 },
  orderStatus: { Waiting: 0, Confirmed: 0, Shipping: 0, Completed: 0, Cancelled: 0 },
  monthlyRevenue: Array.from({ length: 12 }, (_, index) => ({ month: index + 1, label: `Tháng ${index + 1}`, revenue: 0 })),
  topProducts: [],
  topCustomers: [],
  lowStockProducts: [],
  orders: [],
};

const statusConfig = [
  { key: 'Waiting', label: 'Waiting', color: '#f59e0b' },
  { key: 'Confirmed', label: 'Confirmed', color: '#38bdf8' },
  { key: 'Shipping', label: 'Shipping', color: '#a78bfa' },
  { key: 'Completed', label: 'Completed', color: '#34d399' },
  { key: 'Cancelled', label: 'Cancelled', color: '#fb7185' },
];

function formatCurrency(value) {
  return `${Number(value || 0).toLocaleString('vi-VN')}đ`;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function LoadingBlock({ label = 'Đang tải dữ liệu...' }) {
  return <div className="empty-state">{label}</div>;
}

function EmptyBlock({ label }) {
  return <div className="empty-state">{label}</div>;
}

function StatCard({ icon, label, value, note, accent }) {
  return (
    <div className={`admin-stat-card dashboard-stat-card ${accent ? `dashboard-stat-card--${accent}` : ''}`}>
      <div className="dashboard-stat-card__top">
        <span className="dashboard-stat-card__icon">{icon}</span>
        <span className="admin-stat-card__label">{label}</span>
      </div>
      <strong>{value}</strong>
      <p>{note}</p>
    </div>
  );
}

function DonutChart({ data }) {
  const total = data.reduce((sum, item) => sum + Number(item.value || 0), 0);
  let offset = 25;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="dashboard-donut-wrap">
      <svg viewBox="0 0 120 120" className="dashboard-donut" aria-label="Biểu đồ trạng thái đơn hàng">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="18" />
        {total > 0 ? data.map((item) => {
          const length = (Number(item.value || 0) / total) * circumference;
          const segment = (
            <circle
              key={item.key}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth="18"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
            />
          );
          offset -= length;
          return segment;
        }) : null}
        <text x="60" y="56" textAnchor="middle" className="dashboard-donut__number">{total}</text>
        <text x="60" y="73" textAnchor="middle" className="dashboard-donut__label">đơn hàng</text>
      </svg>
      <div className="dashboard-chart-legend">
        {data.map((item) => (
          <div key={item.key} className="dashboard-chart-legend__item">
            <span style={{ background: item.color }} />
            <p>{item.label}</p>
            <strong>{formatNumber(item.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function RevenueChart({ items }) {
  const maxRevenue = Math.max(...items.map((item) => Number(item.revenue || 0)), 1);
  return (
    <div className="dashboard-bar-chart">
      {items.map((item) => {
        const height = Math.max(4, Math.round((Number(item.revenue || 0) / maxRevenue) * 100));
        return (
          <div key={item.month} className="dashboard-bar-chart__item" title={`${item.label}: ${formatCurrency(item.revenue)}`}>
            <div className="dashboard-bar-chart__track">
              <div className="dashboard-bar-chart__bar" style={{ height: `${height}%` }} />
            </div>
            <span>T{item.month}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(emptyDashboard);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await getDashboardStats();
      setDashboard({ ...emptyDashboard, ...(response?.data || response || {}) });
    } catch (err) {
      setDashboard(emptyDashboard);
      setError(err?.response?.data?.message || 'Không thể tải dữ liệu thống kê');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const statusItems = useMemo(() => statusConfig.map((item) => ({
    ...item,
    value: Number(dashboard.orderStatus?.[item.key] || 0),
  })), [dashboard.orderStatus]);

  const maxProductSold = Math.max(...(dashboard.topProducts || []).map((item) => Number(item.soldQuantity || 0)), 1);

  const exportExcel = () => {
    const overviewRows = [
      ['Chỉ tiêu', 'Giá trị'],
      ['Doanh thu', dashboard.overview.totalRevenue],
      ['Đơn hàng', dashboard.overview.totalOrders],
      ['Khách hàng', dashboard.overview.totalCustomers],
      ['Sản phẩm', dashboard.overview.totalProducts],
    ];
    const orderRows = [
      ['Mã đơn', 'Khách hàng', 'Tổng tiền', 'Trạng thái', 'Ngày đặt'],
      ...(dashboard.orders || []).map((order) => [order.orderCode, order.customerName, order.totalAmount, order.status, formatDate(order.createdAt)]),
    ];
    const productRows = [
      ['Tên sản phẩm', 'Số lượng bán'],
      ...(dashboard.topProducts || []).map((product) => [product.productName, product.soldQuantity]),
    ];
    const cellType = (cell) => (typeof cell === 'number' ? 'Number' : 'String');
    const sheet = (name, rows) => `
      <Worksheet ss:Name="${escapeHtml(name)}">
        <Table>
          ${rows.map((row) => `<Row>${row.map((cell) => `<Cell><Data ss:Type="${cellType(cell)}">${escapeHtml(cell)}</Data></Cell>`).join('')}</Row>`).join('')}
        </Table>
      </Worksheet>
    `;
    const workbook = `<?xml version="1.0" encoding="UTF-8"?>
      <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
        xmlns:o="urn:schemas-microsoft-com:office:office"
        xmlns:x="urn:schemas-microsoft-com:office:excel"
        xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
        ${sheet('Tong quan', overviewRows)}
        ${sheet('Danh sach don hang', orderRows)}
        ${sheet('Top san pham', productRows)}
      </Workbook>`;
    const blob = new Blob([workbook], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-dashboard-${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleResetShoppingData = async () => {
    try {
      setResetLoading(true);
      setResetError('');
      const result = await resetShoppingData();
      setResetOpen(false);
      setResetMessage(result?.message || 'Đã reset toàn bộ dữ liệu mua sắm thành công');
      await loadDashboard();
    } catch (err) {
      setResetError(err?.response?.data?.message || 'Không thể reset dữ liệu mua sắm');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="admin-page admin-dashboard-page dashboard-v2">
      <section className="admin-dashboard-hero dashboard-hero-v2">
        <div className="admin-dashboard-hero__content">
          <p className="eyebrow">Tổng quan quản trị</p>
          <h1>Dashboard HieuFashionShop</h1>
          <p>Theo dõi doanh thu, đơn hàng, khách hàng, tồn kho và hiệu quả bán hàng bằng dữ liệu thực tế từ hệ thống.</p>
        </div>
        <div className="admin-dashboard-hero__actions">
          <button type="button" className="btn btn--primary" onClick={exportExcel} disabled={loading}>Xuất báo cáo Excel</button>
          <button type="button" className="btn btn--danger" onClick={() => setResetOpen(true)}>Reset dữ liệu mua sắm</button>
        </div>
      </section>

      {error ? <div className="form-error">{error}</div> : null}
      {resetMessage ? <div className="form-success">{resetMessage}</div> : null}
      {resetError ? <div className="form-error">{resetError}</div> : null}

      <section className="dashboard-today-row">
        <StatCard icon="₫" label="Doanh thu hôm nay" value={loading ? '…' : formatCurrency(dashboard.today.revenue)} note="Chỉ tính tiền sản phẩm của đơn Completed trong hôm nay" accent="gold" />
        <StatCard icon="#" label="Đơn hàng hôm nay" value={loading ? '…' : formatNumber(dashboard.today.orders)} note="Tất cả đơn được tạo hôm nay" accent="blue" />
        <StatCard icon="+" label="Khách mới hôm nay" value={loading ? '…' : formatNumber(dashboard.today.customers)} note="Khách hàng đăng ký trong ngày" accent="green" />
      </section>

      <section className="admin-stats admin-stats--dashboard">
        <StatCard icon="₫" label="Tổng doanh thu" value={loading ? '…' : formatCurrency(dashboard.overview.totalRevenue)} note="Chỉ tính tiền sản phẩm của đơn Completed" accent="gold" />
        <StatCard icon="□" label="Tổng đơn hàng" value={loading ? '…' : formatNumber(dashboard.overview.totalOrders)} note="Tất cả đơn trong hệ thống" accent="blue" />
        <StatCard icon="◇" label="Tổng khách hàng" value={loading ? '…' : formatNumber(dashboard.overview.totalCustomers)} note="Khách hàng chưa bị xoá mềm" accent="green" />
        <StatCard icon="▣" label="Tổng sản phẩm" value={loading ? '…' : formatNumber(dashboard.overview.totalProducts)} note="Sản phẩm đang quản lý" accent="purple" />
      </section>

      <section className="admin-stats admin-stats--dashboard">
        <StatCard icon="%" label="Tỷ lệ đơn hủy" value={loading ? '…' : `${formatNumber(dashboard.advanced?.cancelRate)}%`} note="Đơn Cancelled / tổng đơn" accent="purple" />
        <StatCard icon="₫" label="Doanh thu gộp" value={loading ? '…' : formatCurrency(dashboard.advanced?.grossRevenue)} note="Theo chi tiết đơn Completed" accent="blue" />
        <StatCard icon="-" label="Giá vốn ước tính" value={loading ? '…' : formatCurrency(dashboard.advanced?.estimatedCost)} note="Theo giá nhập gần nhất" accent="gold" />
        <StatCard icon="+" label="Lợi nhuận ước tính" value={loading ? '…' : formatCurrency(dashboard.advanced?.estimatedProfit)} note="Doanh thu gộp trừ giá vốn" accent="green" />
      </section>

      <section className="dashboard-grid-main">
        <div className="admin-panel admin-panel--glass dashboard-panel">
          <div className="admin-panel__head">
            <div>
              <h3>Thống kê đơn hàng</h3>
              <span>Phân bổ theo trạng thái nghiệp vụ</span>
            </div>
          </div>
          {loading ? <LoadingBlock /> : <DonutChart data={statusItems} />}
        </div>

        <div className="admin-panel admin-panel--glass dashboard-panel dashboard-panel--wide">
          <div className="admin-panel__head">
            <div>
              <h3>Doanh thu theo tháng</h3>
              <span>Chỉ tính đơn Completed từ tháng 1 đến tháng 12</span>
            </div>
          </div>
          {loading ? <LoadingBlock /> : <RevenueChart items={dashboard.monthlyRevenue || emptyDashboard.monthlyRevenue} />}
        </div>
      </section>

      <section className="dashboard-grid-main">
        <div className="admin-panel admin-panel--glass dashboard-panel dashboard-panel--wide">
          <div className="admin-panel__head">
            <div>
              <h3>Doanh thu 14 ngày gần nhất</h3>
              <span>Theo đơn Completed, phục vụ báo cáo xu hướng ngắn hạn</span>
            </div>
          </div>
          {loading ? <LoadingBlock /> : dashboard.dailyRevenue?.length ? <RevenueChart items={dashboard.dailyRevenue.map((item, index) => ({ ...item, month: index + 1 }))} /> : <EmptyBlock label="Chưa có doanh thu theo ngày." />}
        </div>

        <div className="admin-panel admin-panel--glass dashboard-panel">
          <div className="admin-panel__head">
            <div>
              <h3>Top size/màu bán chạy</h3>
              <span>Theo số lượng trong đơn Completed</span>
            </div>
          </div>
          {loading ? <LoadingBlock /> : dashboard.topVariants?.length ? (
            <div className="dashboard-ranked-list">
              {dashboard.topVariants.map((item, index) => (
                <div key={`${item.size}-${item.color}-${index}`} className="dashboard-ranked-list__row">
                  <span>{index + 1}</span>
                  <div><strong>{item.size || '—'} / {item.color || '—'}</strong></div>
                  <b>{formatNumber(item.soldQuantity)}</b>
                </div>
              ))}
            </div>
          ) : <EmptyBlock label="Chưa có dữ liệu size/màu bán chạy." />}
        </div>
      </section>

      <section className="dashboard-tables-grid">
        <div className="admin-panel admin-panel--glass dashboard-panel">
          <div className="admin-panel__head">
            <div>
              <h3>Top 5 sản phẩm bán chạy</h3>
              <span>Theo tổng số lượng bán trong đơn Completed</span>
            </div>
            <Link to="/admin/products">Sản phẩm</Link>
          </div>
          {loading ? <LoadingBlock /> : dashboard.topProducts.length ? (
            <div className="dashboard-ranked-list">
              {dashboard.topProducts.map((item, index) => (
                <div key={item.productName} className="dashboard-ranked-list__row">
                  <span>{index + 1}</span>
                  <div>
                    <strong>{item.productName}</strong>
                    <div className="dashboard-progress"><i style={{ width: `${Math.max(8, (Number(item.soldQuantity || 0) / maxProductSold) * 100)}%` }} /></div>
                  </div>
                  <b>{formatNumber(item.soldQuantity)}</b>
                </div>
              ))}
            </div>
          ) : <EmptyBlock label="Chưa có sản phẩm bán chạy từ đơn Completed." />}
        </div>

        <div className="admin-panel admin-panel--glass dashboard-panel">
          <div className="admin-panel__head">
            <div>
              <h3>Top khách hàng</h3>
              <span>Sắp xếp theo tổng chi tiêu Completed</span>
            </div>
            <Link to="/admin/customers">Khách hàng</Link>
          </div>
          {loading ? <LoadingBlock /> : dashboard.topCustomers.length ? (
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead><tr><th>Khách hàng</th><th>Đơn</th><th>Chi tiêu</th></tr></thead>
                <tbody>
                  {dashboard.topCustomers.map((item) => (
                    <tr key={item.customerName}>
                      <td>{item.customerName}</td>
                      <td>{formatNumber(item.orderCount)}</td>
                      <td>{formatCurrency(item.totalSpent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyBlock label="Chưa có khách hàng phát sinh đơn Completed." />}
        </div>

        <div className="admin-panel admin-panel--glass dashboard-panel dashboard-panel--wide">
          <div className="admin-panel__head">
            <div>
              <h3>Sản phẩm sắp hết hàng</h3>
              <span>Cảnh báo biến thể có tồn kho nhỏ hơn hoặc bằng 5</span>
            </div>
            <Link to="/admin/imports">Nhập hàng</Link>
          </div>
          {loading ? <LoadingBlock /> : dashboard.lowStockProducts.length ? (
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead><tr><th>Sản phẩm</th><th>Size</th><th>Màu sắc</th><th>Tồn kho</th></tr></thead>
                <tbody>
                  {dashboard.lowStockProducts.map((item) => (
                    <tr key={`${item.productName}-${item.size}-${item.color}`}>
                      <td>{item.productName}</td>
                      <td>{item.size || '—'}</td>
                      <td>{item.color || '—'}</td>
                      <td><span className="dashboard-danger-badge">{formatNumber(item.stock)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyBlock label="Không có biến thể nào sắp hết hàng." />}
        </div>
      </section>

      {resetOpen ? (
        <div className="modal-overlay" onClick={() => !resetLoading && setResetOpen(false)}>
          <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px', width: 'min(640px, 96vw)' }}>
            <div className="modal-card__head"><h3>Reset dữ liệu mua sắm</h3></div>
            <div className="modal-card__body" style={{ display: 'grid', gap: '14px' }}>
              <p style={{ margin: 0, lineHeight: 1.7 }}>Chức năng này chỉ phục vụ môi trường demo khóa luận.</p>
              <p style={{ margin: 0, lineHeight: 1.7 }}>Toàn bộ đơn hàng, thanh toán, điểm thưởng và lịch sử tích điểm sẽ bị xóa. Thao tác không thể hoàn tác.</p>
            </div>
            <div className="modal-card__actions">
              <button type="button" className="btn btn--secondary" onClick={() => setResetOpen(false)} disabled={resetLoading}>Hủy</button>
              <button type="button" className="btn btn--danger" onClick={handleResetShoppingData} disabled={resetLoading}>
                {resetLoading ? 'Đang reset...' : 'Xác nhận reset'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
