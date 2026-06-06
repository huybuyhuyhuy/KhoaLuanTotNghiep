import { useMemo, useState } from 'react';

const mockAccounts = [
  { id: 1, fullName: 'Nguyễn Minh Hiếu', email: 'admin@benfashion.com', role: 'admin', status: 'active', phone: '0909000111' },
  { id: 2, fullName: 'Trần Gia Hân', email: 'staff1@benfashion.com', role: 'staff', status: 'active', phone: '0909000222' },
  { id: 3, fullName: 'Lê Hoàng Long', email: 'staff2@benfashion.com', role: 'staff', status: 'inactive', phone: '0909000333' },
];

function RoleBadge({ role }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${role === 'admin' ? 'bg-amber-500/15 text-amber-200 ring-amber-400/20' : 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/20'}`}>{role === 'admin' ? 'Admin' : 'Staff'}</span>;
}

function StatusBadge({ status }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${status === 'active' ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/20' : 'bg-slate-500/15 text-slate-300 ring-slate-400/20'}`}>{status === 'active' ? 'Hoạt động' : 'Tạm ẩn'}</span>;
}

export default function AdminAccountsPage() {
  const [search, setSearch] = useState('');
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mockAccounts;
    return mockAccounts.filter((item) => [item.fullName, item.email, item.role, item.status, item.phone].some((v) => String(v).toLowerCase().includes(q)));
  }, [search]);

  const stats = useMemo(() => ({
    total: items.length,
    admins: items.filter((item) => item.role === 'admin').length,
    staff: items.filter((item) => item.role === 'staff').length,
    active: items.filter((item) => item.status === 'active').length,
  }), [items]);

  return (
    <div className="admin-page space-y-6 text-white">
      <section className="rounded-[34px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,.24),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(168,85,247,.14),transparent_30%),linear-gradient(135deg,rgba(10,15,25,.98),rgba(15,23,42,.94))] p-6 shadow-[0_30px_80px_rgba(0,0,0,.42)] backdrop-blur-xl md:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/65">Quản lý tài khoản</div>
            <h1 className="mt-4 text-3xl font-black uppercase tracking-[0.04em] md:text-5xl">Admin / Staff</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65 md:text-base">Quản lý tài khoản nội bộ của hệ thống gồm admin và staff.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-[24px] border border-white/10 bg-white/5 p-4 text-sm text-white/70 sm:grid-cols-4">
            <div className="text-center"><div className="text-[11px] uppercase tracking-[0.18em] text-white/45">Tổng</div><div className="mt-1 text-xl font-black text-white">{stats.total}</div></div>
            <div className="text-center"><div className="text-[11px] uppercase tracking-[0.18em] text-white/45">Admin</div><div className="mt-1 text-xl font-black text-fuchsia-300">{stats.admins}</div></div>
            <div className="text-center"><div className="text-[11px] uppercase tracking-[0.18em] text-white/45">Staff</div><div className="mt-1 text-xl font-black text-sky-300">{stats.staff}</div></div>
            <div className="text-center"><div className="text-[11px] uppercase tracking-[0.18em] text-white/45">Hoạt động</div><div className="mt-1 text-xl font-black text-emerald-300">{stats.active}</div></div>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.10),rgba(255,255,255,.04))] p-6 shadow-[0_24px_60px_rgba(0,0,0,.22)] backdrop-blur-xl">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Danh sách tài khoản</p>
            <h2 className="mt-1 text-2xl font-bold text-white">Tài khoản hệ thống</h2>
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên, email, role..." className="w-full rounded-full border border-white/10 bg-white/5 px-5 py-3 text-white placeholder:text-white/35 outline-none transition focus:border-violet-400/40 lg:w-[360px]" />
        </div>

        <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#0f172a]/80 shadow-[0_18px_50px_rgba(0,0,0,.22)]">
          <div className="grid grid-cols-[1fr_1.2fr_0.8fr_0.8fr] items-center border-b border-white/10 bg-white/5 px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
            <div>Tên</div>
            <div>Email</div>
            <div className="text-center">Vai trò</div>
            <div className="text-center">Trạng thái</div>
          </div>
          <div className="divide-y divide-white/10">
            {items.length ? items.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_1.2fr_0.8fr_0.8fr] items-center px-5 py-4 transition hover:bg-white/5">
                <div>
                  <div className="font-semibold text-white">{item.fullName}</div>
                  <div className="text-sm text-white/55">{item.phone}</div>
                </div>
                <div className="text-sm text-white/75">{item.email}</div>
                <div className="flex justify-center"><RoleBadge role={item.role} /></div>
                <div className="flex justify-center"><StatusBadge status={item.status} /></div>
              </div>
            )) : (
              <div className="px-5 py-16 text-center text-white/55">Không có tài khoản phù hợp.</div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
