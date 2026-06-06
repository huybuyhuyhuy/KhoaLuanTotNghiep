import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  createCustomer,
  deleteCustomer,
  getCustomerById,
  getCustomerRanks,
  getCustomerStatistics,
  getCustomers,
  lockCustomer,
  unlockCustomer,
  updateCustomer,
} from '../services/customerService';

const PAGE_SIZE = 6;

const emptyForm = {
  id: null,
  fullName: '',
  email: '',
  phone: '',
  password: '',
  gender: 'other',
  birthDate: '',
  address: '',
  status: 'active',
};

function unwrap(data) {
  return data?.data?.items || data?.data?.data || data?.data?.result || data?.data || data?.items || data?.result || data || [];
}

function normalizeCustomer(item) {
  if (!item) return null;
  const isDeleted = Boolean(item.isDeleted ?? item.is_deleted ?? item.IsDeleted ?? false);
  return {
    id: item.id ?? item.customerId ?? item.CustomerId,
    fullName: item.fullName ?? item.full_name ?? item.FullName ?? '',
    email: item.email ?? item.Email ?? '',
    phone: item.phone ?? item.Phone ?? '',
    gender: item.gender ?? item.Gender ?? 'other',
    birthDate: item.birthDate ?? item.birth_date ?? item.BirthDate ?? '',
    address: item.address ?? item.Address ?? '',
    rankName: item.rank_name ?? item.rankName ?? item.RankName ?? 'Bronze',
    status: isDeleted ? 'hidden' : (item.account_status ?? item.status ?? item.Status ?? 'active'),
    isDeleted,
    totalOrders: Number(item.total_orders ?? item.totalOrders ?? 0),
    totalSpent: Number(item.total_spent ?? item.totalSpent ?? 0),
    emailVerified: Boolean(item.emailVerified ?? item.email_verified ?? item.EmailVerified ?? false),
    authProvider: item.authProvider ?? item.auth_provider ?? item.AuthProvider ?? 'local',
    addresses: item.addresses || [],
    orders: item.orders || [],
  };
}

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('vi-VN');
}

function statusText(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'hidden') return 'Ẩn';
  if (value === 'active') return 'Hoạt động';
  if (value === 'locked') return 'Đã khóa';
  return 'Tạm ẩn';
}

function StatusPill({ status }) {
  const value = String(status || '').toLowerCase();
  const styles = {
    active: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/20',
    locked: 'bg-rose-500/15 text-rose-200 ring-rose-400/20',
    hidden: 'bg-zinc-500/15 text-zinc-200 ring-zinc-400/20',
    inactive: 'bg-slate-500/15 text-slate-200 ring-slate-400/20',
  };
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${styles[value] || styles.inactive}`}>
      {statusText(value)}
    </span>
  );
}

function RankPill({ rank }) {
  const value = String(rank || 'Bronze');
  const styles = {
    Bronze: 'from-amber-500/20 to-orange-500/15 text-amber-100 ring-amber-300/20',
    Silver: 'from-slate-200/20 to-slate-300/10 text-slate-100 ring-slate-200/20',
    Gold: 'from-yellow-400/25 to-amber-500/15 text-yellow-100 ring-yellow-300/20',
    Platinum: 'from-cyan-400/25 to-blue-500/15 text-cyan-100 ring-cyan-300/20',
  };
  return (
    <span className={`inline-flex items-center rounded-full bg-gradient-to-r px-3 py-1 text-xs font-semibold ring-1 ${styles[value] || styles.Bronze}`}>
      {value}
    </span>
  );
}

function EmailVerifyPill({ verified, provider }) {
  const isGoogle = String(provider || '').toLowerCase() === 'google';
  if (verified) {
    return (
      <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/20">
        {isGoogle ? 'Google xác thực' : 'Email xác thực'}
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 ring-1 ring-amber-400/20">
      Chưa xác thực
    </span>
  );
}

function rankThreshold(rank) {
  return Number(rank?.amount || rank?.min_spent || rank?.minSpent || rank?.threshold || rank?.threshold_amount || 0);
}

function rankName(rank) {
  return rank?.rank_name || rank?.name || rank?.rankName || 'Bronze';
}

function getRankTarget(ranks, spent) {
  const sorted = [...(Array.isArray(ranks) ? ranks : [])]
    .map((rank) => ({ ...rank, amount: rankThreshold(rank), name: rankName(rank) }))
    .sort((a, b) => a.amount - b.amount);

  if (!sorted.length) {
    return { current: 'Bronze', next: null, nextAmount: null, remaining: null, progress: 0 };
  }

  let current = sorted[0];
  let currentAmount = 0;
  let next = null;
  const spentNumber = Number(spent || 0);

  for (const rank of sorted) {
    if (spentNumber >= rank.amount) {
      current = rank;
      currentAmount = rank.amount;
    } else {
      next = rank;
      break;
    }
  }

  const nextAmount = next ? Number(next.amount) : null;
  const remaining = nextAmount !== null ? Math.max(0, nextAmount - spentNumber) : null;
  const progress = nextAmount !== null && nextAmount > currentAmount
    ? Math.max(0, Math.min(100, ((spentNumber - currentAmount) / (nextAmount - currentAmount)) * 100))
    : 100;

  return { current: current.name, next: next ? next.name : null, nextAmount, remaining, progress };
}

function calculateCustomerMetrics(detail) {
  const orders = Array.isArray(detail?.orders) ? detail.orders : [];
  const completedOrders = orders.filter((order) => String(order.status || '').toLowerCase() === 'completed');
  const totalSpent = completedOrders.reduce((sum, order) => sum + Number(order.total_amount || order.totalAmount || 0), 0);
  return { completedOrders, totalOrders: completedOrders.length, totalSpent };
}

function ConfirmModal({ open, title, description, onClose, onConfirm, danger = false }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[3200] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[6px]" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-[#0b1220] text-white shadow-[0_30px_100px_rgba(0,0,0,.5)]" onClick={(event) => event.stopPropagation()}>
        <div className={danger ? 'bg-rose-500/15 px-5 py-4' : 'border-b border-white/10 px-5 py-4'}>
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Xác nhận</p>
          <h3 className="mt-1 text-xl font-bold">{title}</h3>
        </div>
        <div className="px-5 py-5">
          <p className="text-sm leading-6 text-white/70">{description}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80" onClick={onClose}>
              Hủy
            </button>
            <button type="button" className={danger ? 'rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white' : 'rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white'} onClick={onConfirm}>
              Xác nhận
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function AdminUsersPage() {
  const [customers, setCustomers] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [rankFilter, setRankFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [rankTarget, setRankTarget] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const currentCustomers = useMemo(() => (Array.isArray(customers) ? customers : []).map(normalizeCustomer).filter(Boolean), [customers]);
  const totalPages = Math.max(1, Math.ceil((total || currentCustomers.length || 0) / PAGE_SIZE));

  async function loadData() {
    try {
      setLoading(true);
      setError('');
      const [customerRes, statRes, rankRes] = await Promise.allSettled([
        getCustomers({ search, status: statusFilter, rank: rankFilter, sortBy: 'registeredAt', sortDir: 'desc', page: currentPage, pageSize: PAGE_SIZE }),
        getCustomerStatistics(),
        getCustomerRanks(),
      ]);

      if (customerRes.status === 'fulfilled') {
        const customerData = customerRes.value;
        const customerItems = Array.isArray(customerData?.data?.items)
          ? customerData.data.items
          : Array.isArray(customerData?.data)
            ? customerData.data
            : Array.isArray(customerData?.items)
              ? customerData.items
              : Array.isArray(customerData)
                ? customerData
                : [];
        const customerTotal = Number(customerData?.data?.total ?? customerData?.meta?.total ?? customerData?.data?.meta?.total ?? customerData?.total ?? customerItems.length ?? 0);
        setCustomers(customerItems);
        setTotal(customerTotal);
      } else {
        setCustomers([]);
        setTotal(0);
        setError(customerRes.reason?.response?.data?.message || 'Không thể tải danh sách khách hàng');
      }

      setStats(statRes.status === 'fulfilled' ? unwrap(statRes.value) : null);
      setRanks(rankRes.status === 'fulfilled' ? (Array.isArray(unwrap(rankRes.value)) ? unwrap(rankRes.value) : []) : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách khách hàng');
      setCustomers([]);
      setTotal(0);
      setStats(null);
      setRanks([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, rankFilter, currentPage]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setEditorOpen(false);
        setDetail(null);
        setConfirm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleField = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  function openCreate() {
    setForm(emptyForm);
    setMessage('');
    setError('');
    setEditorOpen(true);
  }

  async function openEditModal(customer) {
    try {
      setSaving(true);
      setError('');
      setEditorOpen(true);
      const res = await getCustomerById(customer.id, true);
      const item = normalizeCustomer(unwrap(res));
      const primaryAddress = Array.isArray(item.addresses) ? item.addresses[0] || {} : {};
      setForm({
        id: item.id,
        fullName: item.fullName,
        email: item.email,
        phone: item.phone,
        password: '',
        gender: item.gender || 'other',
        birthDate: item.birthDate ? String(item.birthDate).slice(0, 10) : '',
        address: item.address || primaryAddress.address || primaryAddress.street_address || primaryAddress.address_detail || '',
        status: item.status || 'active',
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết khách hàng');
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(customer) {
    try {
      setSaving(true);
      const res = await getCustomerById(customer.id, true);
      const item = normalizeCustomer(unwrap(res));
      setDetail(item);
      setRankTarget(getRankTarget(ranks, calculateCustomerMetrics(item).totalSpent));
    } catch (err) {
      setDetail(customer);
      setRankTarget(getRankTarget(ranks, calculateCustomerMetrics(customer).totalSpent));
      setError(err?.response?.data?.message || 'Không thể tải chi tiết khách hàng');
    } finally {
      setSaving(false);
    }
  }

  async function saveCustomer(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        gender: form.gender,
        birthDate: form.birthDate || null,
        address: form.address.trim(),
        status: form.status,
      };

      if (form.id) {
        await updateCustomer(form.id, payload);
        setMessage('Đã cập nhật khách hàng thành công');
      } else {
        if (!form.password || form.password.trim().length < 6) {
          throw new Error('Vui lòng nhập mật khẩu khi thêm khách hàng');
        }
        await createCustomer({ ...payload, password: form.password.trim(), password_hash: form.password.trim() });
        setMessage('Đã thêm khách hàng thành công');
      }

      setEditorOpen(false);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      const apiMessage = String(err?.response?.data?.message || err?.message || 'Không thể lưu khách hàng');
      setError(/password_hash|mật khẩu|password/i.test(apiMessage)
        ? 'Thiếu mật khẩu khi tạo khách hàng. Vui lòng nhập mật khẩu hợp lệ.'
        : apiMessage);
    } finally {
      setSaving(false);
    }
  }

  async function applyLockToggle(customer) {
    if (String(customer?.status || '').toLowerCase() === 'hidden') return;
    try {
      setSaving(true);
      setError('');
      if (String(customer.status).toLowerCase() === 'locked') {
        await unlockCustomer(customer.id);
        setMessage('Đã mở khóa khách hàng');
      } else {
        await lockCustomer(customer.id, { reason: 'Khóa bởi quản trị viên' });
        setMessage('Đã khóa khách hàng');
      }
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thay đổi trạng thái');
    } finally {
      setSaving(false);
    }
  }

  async function reactivateCustomer(customer) {
    if (!customer?.id) return;
    try {
      setSaving(true);
      setError('');
      await updateCustomer(customer.id, {
        fullName: customer.fullName || '',
        email: customer.email || '',
        phone: customer.phone || '',
        gender: customer.gender || 'other',
        birthDate: customer.birthDate || null,
        address: customer.address || '',
        status: 'active',
      });
      setMessage('Đã mở lại tài khoản khách hàng');
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể mở lại tài khoản khách hàng');
    } finally {
      setSaving(false);
    }
  }

  async function applyDelete() {
    if (!confirm?.id) return;
    try {
      setSaving(true);
      setError('');
      await deleteCustomer(confirm.id, { reason: 'Xóa bởi quản trị viên' });
      setMessage('Đã xóa khách hàng');
      setConfirm(null);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa khách hàng');
    } finally {
      setSaving(false);
    }
  }

  const detailMetrics = calculateCustomerMetrics(detail);
  const primaryAddress = Array.isArray(detail?.addresses) ? detail.addresses[0] : null;

  const editorModal = editorOpen ? createPortal(
    <div className="fixed inset-0 z-[99998] bg-black/65 backdrop-blur-[6px]" onClick={() => setEditorOpen(false)}>
      <div className="fixed left-1/2 top-1/2 z-[99999] max-h-[90vh] w-[min(900px,95vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-white/12 bg-[linear-gradient(180deg,rgba(12,19,35,.98),rgba(8,13,24,.98))] text-white shadow-[0_40px_120px_rgba(0,0,0,.72)]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Quản lý khách hàng</p>
            <h3 className="mt-1 text-xl font-bold text-white">{form.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới'}</h3>
          </div>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white" onClick={() => setEditorOpen(false)} aria-label="Đóng">
            x
          </button>
        </div>
        <div className="p-6">
          <form className="grid gap-5 md:grid-cols-2" onSubmit={saveCustomer}>
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Họ và tên</span>
              <input className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-violet-400/40" value={form.fullName} onChange={handleField('fullName')} placeholder="Nhập họ và tên" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Email</span>
              <input type="email" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-violet-400/40" value={form.email} onChange={handleField('email')} placeholder="Nhập email" />
            </label>
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Số điện thoại</span>
              <input className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-violet-400/40" value={form.phone} onChange={handleField('phone')} placeholder="Nhập số điện thoại" />
            </label>
            {!form.id ? (
              <label className="grid gap-2">
                <span className="text-sm text-white/70">Mật khẩu</span>
                <input type="password" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-violet-400/40" value={form.password} onChange={handleField('password')} placeholder="Nhập mật khẩu" minLength={6} required />
              </label>
            ) : null}
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Giới tính</span>
              <select className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-slate-900 outline-none focus:border-violet-400/40" value={form.gender} onChange={handleField('gender')}>
                <option value="other">Khác</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </select>
            </label>
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Ngày sinh</span>
              <input type="date" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none focus:border-violet-400/40" value={form.birthDate} onChange={handleField('birthDate')} />
            </label>
            <label className="grid gap-2">
              <span className="text-sm text-white/70">Trạng thái</span>
              <select className="rounded-2xl border border-white/10 bg-white px-4 py-3 text-slate-900 outline-none focus:border-violet-400/40" value={form.status} onChange={handleField('status')}>
                <option value="hidden">Ẩn</option>
                <option value="active">Hoạt động</option>
                <option value="locked">Đã khóa</option>
                <option value="inactive">Tạm ẩn</option>
              </select>
            </label>
            <label className="grid gap-2 md:col-span-2">
              <span className="text-sm text-white/70">Địa chỉ</span>
              <input className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-violet-400/40" value={form.address} onChange={handleField('address')} placeholder="Nhập địa chỉ" />
            </label>
            <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
              <button type="button" className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10" onClick={() => setEditorOpen(false)}>
                Hủy
              </button>
              <button type="submit" disabled={saving} className="rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(168,85,247,.28)] transition hover:-translate-y-0.5 disabled:opacity-60">
                {saving ? 'Đang lưu...' : 'Lưu khách hàng'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  const detailModal = detail ? createPortal(
    <div className="fixed inset-0 z-[99998] bg-black/65 backdrop-blur-[6px]" onClick={() => setDetail(null)}>
      <div className="fixed left-1/2 top-1/2 z-[99999] max-h-[90vh] w-[min(900px,95vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border border-white/12 bg-[linear-gradient(180deg,rgba(12,19,35,.98),rgba(8,13,24,.98))] text-white shadow-[0_40px_120px_rgba(0,0,0,.72)]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Quản lý khách hàng</p>
            <h3 className="mt-1 text-xl font-bold text-white">Chi tiết khách hàng</h3>
          </div>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white" onClick={() => setDetail(null)} aria-label="Đóng">
            x
          </button>
        </div>
        <div className="grid gap-5 p-6 xl:grid-cols-[1.2fr_.8fr]">
          <div className="space-y-4">
            <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 text-2xl font-black text-white">
                  {(detail.fullName || 'K').slice(0, 1)}
                </div>
                <div>
                  <h4 className="text-xl font-bold text-white">{detail.fullName}</h4>
                  <p className="text-sm text-white/55">{detail.email}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusPill status={detail.status} />
                    <EmailVerifyPill verified={detail.emailVerified} provider={detail.authProvider} />
                    <RankPill rank={rankTarget?.current || detail.rankName || 'Bronze'} />
                  </div>
                </div>
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                <MetricBox label="Số điện thoại" value={detail.phone || '-'} />
                <MetricBox label="Đơn hoàn thành" value={detailMetrics.completedOrders.length} />
                <MetricBox label="Đã chi" value={formatCurrency(detailMetrics.totalSpent)} />
              </div>
              <div className="mt-4 rounded-2xl border border-amber-400/15 bg-amber-500/10 p-4 text-sm text-white/85">
                <p className="text-xs uppercase tracking-[0.16em] text-amber-100/70">Mốc thăng hạng</p>
                <p className="mt-1">
                  {rankTarget?.next
                    ? <>Cần thêm <strong>{formatCurrency(rankTarget.remaining)}</strong> để lên <strong>{rankTarget.next}</strong>.</>
                    : <>Đã đạt hạng cao nhất.</>}
                </p>
                {rankTarget?.next ? (
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-xs text-white/60">
                      <span>Tiến độ</span>
                      <span>{Math.round(rankTarget.progress || 0)}%</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${Math.round(rankTarget.progress || 0)}%` }} />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
              <h5 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/45">Thông tin bổ sung</h5>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <MetricBox label="Giới tính" value={detail.gender || '-'} />
                <MetricBox label="Ngày sinh" value={formatDate(detail.birthDate)} />
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4 md:col-span-2">
                  <p className="text-xs uppercase tracking-[0.16em] text-white/45">Địa chỉ</p>
                  <p className="mt-1 text-sm leading-6 text-white">
                    {primaryAddress
                      ? [primaryAddress.recipient_name, primaryAddress.street_address || primaryAddress.address_detail || '', [primaryAddress.ward, primaryAddress.district, primaryAddress.province].filter(Boolean).join(', ')].filter(Boolean).join(' - ')
                      : detail.address || 'Chưa có địa chỉ'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
              <h5 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/45">Lịch sử đơn hàng</h5>
              <div className="mt-4 space-y-3">
                {(detail.orders || []).length ? detail.orders.map((order) => (
                  <div key={order.id} className="rounded-2xl border border-white/10 bg-black/10 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-white">Đơn #{order.id}</p>
                      <span className="text-xs text-white/55">{order.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-white/45">{formatDate(order.createdAt || order.created_at)}</p>
                    <p className="mt-2 text-sm text-white/80">{formatCurrency(order.total_amount || order.totalAmount || 0)}</p>
                  </div>
                )) : <p className="text-sm text-white/50">Chưa có đơn hàng.</p>}
              </div>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
              <h5 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/45">Địa chỉ đã lưu</h5>
              <div className="mt-4 space-y-2">
                {(detail.addresses || []).length ? detail.addresses.map((addr) => (
                  <div key={addr.id} className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-white/80">
                    <p className="font-semibold text-white">{addr.recipient_name || '-'}</p>
                    <p className="mt-1 text-white/55">{addr.street_address || addr.address_detail || '-'}</p>
                  </div>
                )) : <p className="text-sm text-white/50">Chưa có địa chỉ.</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <div className="admin-page admin-users-page space-y-6 text-white">
      {editorModal}
      {detailModal}

      <section className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,.24),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,.14),transparent_32%),linear-gradient(135deg,rgba(10,15,25,.98),rgba(15,23,42,.94))] p-6 shadow-[0_30px_80px_rgba(0,0,0,.42)] backdrop-blur-xl md:p-8">
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/65">
              Quản lý khách hàng
            </div>
            <h1 className="mt-4 text-3xl font-black uppercase tracking-[0.04em] text-white md:text-5xl">Khách hàng</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65 md:text-base">
              Theo dõi hồ sơ, phân hạng, trạng thái và thao tác nhanh trên cùng một màn hình.
            </p>
          </div>
          <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-2xl xl:grid-cols-4">
            <StatCard label="Tổng khách hàng" value={stats?.totalCustomers ?? total ?? 0} hint="Tất cả hồ sơ" />
            <StatCard label="Hoạt động" value={stats?.activeCustomers ?? 0} hint="Tài khoản đang mở" tone="emerald" />
            <StatCard label="Bị khóa" value={stats?.lockedCustomers ?? 0} hint="Tài khoản cần xử lý" tone="rose" />
            <StatCard label="Mới tháng này" value={stats?.newThisMonth ?? 0} hint="Khách hàng mới" />
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.03))] p-6 shadow-[0_24px_60px_rgba(0,0,0,.20)] backdrop-blur-xl">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Danh sách khách hàng</p>
            <h2 className="mt-1 text-2xl font-bold text-white">Khách hàng gần đây</h2>
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <button type="button" onClick={openCreate} className="rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(168,85,247,.28)] transition hover:-translate-y-0.5">
              + Thêm khách hàng
            </button>
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setCurrentPage(1); }} className="admin-select admin-select--filter">
              <option value="hidden">Ẩn</option>
              <option value="">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="locked">Đã khóa</option>
              <option value="inactive">Tạm ẩn</option>
            </select>
            <select value={rankFilter} onChange={(event) => { setRankFilter(event.target.value); setCurrentPage(1); }} className="admin-select admin-select--filter">
              <option value="">Tất cả hạng</option>
              {ranks.map((rank) => <option key={rank.id || rankName(rank)} value={rankName(rank)}>{rankName(rank)}</option>)}
            </select>
            <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/35" placeholder="Tìm tên, email, số điện thoại..." />
          </div>
        </div>

        {message ? <div className="mb-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{message}</div> : null}
        {error ? <div className="mb-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</div> : null}

        <div className="overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(8,15,28,.92),rgba(10,17,32,.86))] shadow-[0_28px_80px_rgba(0,0,0,.34)]">
          <div className="hidden grid-cols-[0.7fr_2fr_1.15fr_1fr_1fr_1.35fr] items-center border-b border-white/10 bg-white/[0.06] px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70 md:grid">
            <div className="text-center">STT</div>
            <div className="text-center">Thông tin</div>
            <div className="text-center">Số điện thoại</div>
            <div className="text-center">Hạng</div>
            <div className="text-center">Trạng thái</div>
            <div className="text-right">Thao tác</div>
          </div>
          <div className="divide-y divide-white/10">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => <LoadingRow key={index} index={index} />)
            ) : currentCustomers.length ? (
              currentCustomers.map((item, index) => (
                <div key={item.id} className="grid gap-3 rounded-[24px] border border-white/10 bg-white/5 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-white/10 md:grid-cols-[0.7fr_2fr_1.15fr_1fr_1fr_1.35fr] md:gap-0 md:rounded-none md:border-0 md:bg-transparent md:p-0">
                  <div className="px-3 py-4 text-center text-white/75">{(currentPage - 1) * PAGE_SIZE + index + 1}</div>
                  <div className="px-4 py-4">
                    <div className="font-semibold text-white">{item.fullName || '-'}</div>
                    <div className="text-sm text-white/55">{item.email || '-'}</div>
                  </div>
                  <div className="px-4 py-4"><span className="font-semibold text-white">{item.phone || '-'}</span></div>
                  <div className="px-4 py-4"><RankPill rank={item.rankName} /></div>
                  <div className="px-4 py-4">
                    <div className="flex flex-col items-start gap-2">
                      <StatusPill status={item.status} />
                      <EmailVerifyPill verified={item.emailVerified} provider={item.authProvider} />
                    </div>
                  </div>
                  <div className="px-4 py-4">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {String(item.status).toLowerCase() === 'hidden' ? (
                        <>
                          <span className="rounded-full border border-zinc-400/15 bg-zinc-500/10 px-3 py-2 text-xs font-semibold text-zinc-200">Đã ẩn</span>
                          <button type="button" onClick={() => reactivateCustomer(item)} className="rounded-full border border-emerald-400/15 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200">Hoạt động lại</button>
                        </>
                      ) : null}
                      <button type="button" onClick={() => openDetail(item)} className="rounded-full border border-cyan-400/15 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200">Chi tiết</button>
                      <button type="button" onClick={() => openEditModal(item)} className="rounded-full border border-violet-400/15 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200">Sửa</button>
                      <button type="button" onClick={() => applyLockToggle(item)} className={`rounded-full border px-3 py-2 text-xs font-semibold ${String(item.status).toLowerCase() === 'locked' ? 'border-emerald-400/15 bg-emerald-500/10 text-emerald-200' : 'border-amber-400/15 bg-amber-500/10 text-amber-200'}`}>
                        {String(item.status).toLowerCase() === 'locked' ? 'Mở khóa' : 'Khóa'}
                      </button>
                      <button type="button" onClick={() => setConfirm({ id: item.id, name: item.fullName })} className="rounded-full border border-rose-400/15 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">Xóa</button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-5 py-16 text-center text-white/55">Không có khách hàng phù hợp.</div>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between text-sm text-white/60">
          <span>Trang {currentPage}/{totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="rounded-full border border-white/10 px-4 py-2 font-semibold text-white disabled:opacity-40">Trước</button>
            <button type="button" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} className="rounded-full border border-white/10 px-4 py-2 font-semibold text-white disabled:opacity-40">Sau</button>
          </div>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(confirm)}
        title="Xóa khách hàng"
        description={`Bạn có chắc chắn muốn xóa khách hàng "${confirm?.name || ''}" không? Hành động này sẽ ẩn khách hàng khỏi hệ thống.`}
        onClose={() => setConfirm(null)}
        onConfirm={applyDelete}
        danger
      />
    </div>
  );
}

function StatCard({ label, value, hint, tone = 'default' }) {
  const styles = {
    default: 'border-white/10 bg-white/6 text-white',
    emerald: 'border-emerald-400/15 bg-emerald-500/10 text-emerald-100',
    rose: 'border-rose-400/15 bg-rose-500/10 text-rose-100',
  };
  return (
    <div className={`rounded-[28px] border p-4 ${styles[tone] || styles.default}`}>
      <p className="text-[11px] uppercase tracking-[0.18em] opacity-70">{label}</p>
      <p className="text-2xl font-black">{value}</p>
      <p className="text-xs opacity-60">{hint}</p>
    </div>
  );
}

function MetricBox({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-white/45">{label}</p>
      <p className="mt-1 text-sm text-white">{value}</p>
    </div>
  );
}

function LoadingRow({ index }) {
  return (
    <div className="grid grid-cols-1 gap-3 border border-white/10 bg-white/5 p-4 md:grid-cols-[0.7fr_2fr_1.15fr_1fr_1fr_1.35fr] md:gap-0 md:border-0 md:bg-transparent md:p-0">
      <div className="px-3 py-5 text-center text-sm font-semibold text-white/70">{index + 1}</div>
      <div className="px-4 py-4"><div className="rounded-[18px] bg-white/5 px-3 py-3 text-center"><div className="truncate text-[15px] font-semibold text-white">Đang tải...</div><div className="truncate text-sm text-white/55">...</div></div></div>
      <div className="px-4 py-4"><div className="h-full rounded-[18px] bg-white/5" /></div>
      <div className="px-4 py-4"><div className="h-full rounded-[18px] bg-white/5" /></div>
      <div className="px-4 py-4"><div className="h-full rounded-[18px] bg-white/5" /></div>
      <div className="px-4 py-4"><div className="h-10 rounded-full bg-white/5" /></div>
    </div>
  );
}
