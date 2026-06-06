import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { getAdminNotifications } from '../../services/adminService';

const navItems = [
  { to: '/admin/products', label: 'Sản phẩm' },
  { to: '/admin/orders', label: 'Đơn hàng' },
  { to: '/admin/customers', label: 'Khách hàng' },
  { to: '/admin/accounts', label: 'Tài khoản hệ thống' },
];

const otherMenuItems = [
  { to: '/admin/categories', label: 'Danh mục' },
  { to: '/admin/brands', label: 'Thương hiệu' },
  { to: '/admin/customer-ranks', label: 'Hạng KH' },
  { to: '/admin/suppliers', label: 'Nhà cung cấp' },
  { to: '/admin/imports', label: 'Nhập hàng' },
  { to: '/admin/inventory-logs', label: 'Lịch sử kho' },
  { to: '/admin/banners', label: 'Banner' },
  { to: '/admin/coupons', label: 'Coupon' },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState({ total: 0, items: [] });

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      try {
        const result = await getAdminNotifications();
        const data = result?.data || result || {};
        if (active) setNotifications({ total: Number(data.total || 0), items: Array.isArray(data.items) ? data.items : [] });
      } catch {
        if (active) setNotifications({ total: 0, items: [] });
      }
    }
    loadNotifications();
    const timer = setInterval(loadNotifications, 60000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  return (
    <div className="admin-shell" onClick={() => setOpen(false)}>
      <aside className="admin-sidebar">
        <div className="admin-sidebar__brand">
          <div className="admin-sidebar__logo">B</div>
          <div>
            <strong>BenFashion</strong>
            <span>Admin panel</span>
          </div>
        </div>

        <nav className="admin-sidebar__nav" onClick={(event) => event.stopPropagation()}>
          <NavLink to="/" className={({ isActive }) => `admin-sidebar__link admin-sidebar__link--home ${isActive ? 'active' : ''}`} end aria-label="Trang chủ">
            Trang chủ
          </NavLink>
          <NavLink to="/admin" className={({ isActive }) => `admin-sidebar__link admin-sidebar__link--home ${isActive ? 'active' : ''}`} end aria-label="Tổng quan">
            <span>Tổng quan</span>
            {notifications.total > 0 ? <span className="admin-sidebar__badge">{notifications.total}</span> : null}
          </NavLink>

          {notifications.total > 0 ? (
            <div className="admin-notification-box">
              <strong>Việc cần xử lý</strong>
              {notifications.items.filter((item) => Number(item.count) > 0).map((item) => (
                <Link key={item.type} to={item.to} className={`admin-notification-box__item is-${item.tone || 'info'}`}>
                  <span>{item.title}</span>
                  <b>{item.count}</b>
                </Link>
              ))}
            </div>
          ) : null}

          <NavLink to="/admin/reviews" className={({ isActive }) => `admin-sidebar__link ${isActive ? 'active' : ''}`} end>
            Đánh giá
          </NavLink>
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `admin-sidebar__link ${isActive ? 'active' : ''}`} end={item.to === '/admin'}>
              {item.label}
            </NavLink>
          ))}
          <button type="button" className="admin-sidebar__link admin-sidebar__link--ghost" onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }}>
            <span>Khác</span>
            <span className={`admin-nav__chevron${open ? ' is-open' : ''}`} aria-hidden="true">⌄</span>
          </button>
          {open ? (
            <div className="admin-sidebar__submenu">
              {otherMenuItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `admin-sidebar__sub-link ${isActive ? 'active' : ''}`} onClick={() => setOpen(false)}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ) : null}
        </nav>
      </aside>

      <div className="admin-main">
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
