import { useEffect, useMemo, useState } from 'react';
import { createCustomerRank, deleteCustomerRank, getCustomerRanks, updateCustomerRank } from '../services/customerRankService';

const emptyForm = {
  id: null,
  rank_code: '',
  rank_name: '',
  min_spent: '',
  max_spent: '',
  discount_percent: '',
};

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return 'Không giới hạn';
  const n = Number(value);
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('vi-VN').format(n) + ' đ';
}

function RankBadge({ name }) {
  const value = String(name || '').toLowerCase();
  const map = {
    bronze: { className: 'bg-amber-500/15 text-amber-200 ring-amber-400/20', icon: '🥉' },
    silver: { className: 'bg-slate-200/15 text-slate-100 ring-slate-200/20', icon: '🥈' },
    gold: { className: 'bg-yellow-500/15 text-yellow-100 ring-yellow-300/20', icon: '🥇' },
    platinum: { className: 'bg-cyan-500/15 text-cyan-100 ring-cyan-300/20', icon: '💎' },
  };
  const cfg = map[value] || map.bronze;
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${cfg.className}`}><span>{cfg.icon}</span><span>{name}</span></span>;
}

function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl overflow-hidden rounded-[28px] border border-white/10 bg-[#0b1220] text-white shadow-[0_30px_100px_rgba(0,0,0,.45)]" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Quản lý hạng khách hàng</p>
          <h3 className="mt-1 text-xl font-bold">{title}</h3>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ConfirmModal({ open, title, description, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[3100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={onCancel}>
      <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-[#0b1220] text-white shadow-[0_30px_100px_rgba(0,0,0,.5)]" onClick={(e) => e.stopPropagation()}>
        <div className="bg-rose-500/15 px-5 py-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Xác nhận</p>
          <h3 className="mt-1 text-xl font-bold">{title}</h3>
        </div>
        <div className="p-5">
          <p className="text-sm leading-6 text-white/70">{description}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80" onClick={onCancel}>Huỷ</button>
            <button type="button" className="rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white" onClick={onConfirm}>Xoá</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminCustomerRanksPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => [item.rank_code, item.rank_name].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [items, search]);

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await getCustomerRanks();
      const list = data?.data || data?.items || data || [];
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải hạng khách hàng');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const reset = () => { setForm(emptyForm); setError(''); setMessage(''); };

  const openCreate = () => { reset(); setEditorOpen(true); };
  const openEdit = (item) => {
    setForm({
      id: item.id,
      rank_code: item.rank_code || '',
      rank_name: item.rank_name || '',
      min_spent: item.min_spent ?? '',
      max_spent: item.max_spent ?? '',
      discount_percent: item.discount_percent ?? '',
    });
    setEditorOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      const payload = {
        rank_code: form.rank_code.trim(),
        rank_name: form.rank_name.trim(),
        min_spent: form.min_spent,
        max_spent: form.max_spent,
        discount_percent: form.discount_percent,
      };
      if (form.id) {
        await updateCustomerRank(form.id, payload);
        setMessage('Đã cập nhật hạng khách hàng');
      } else {
        await createCustomerRank(payload);
        setMessage('Đã thêm hạng khách hàng');
      }
      setEditorOpen(false);
      reset();
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể lưu hạng khách hàng');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm?.id) return;
    try {
      setSaving(true);
      await deleteCustomerRank(confirm.id);
      setMessage('Đã xoá hạng khách hàng');
      setConfirm(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xoá hạng khách hàng');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page space-y-6 text-white">
      <section className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,.24),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,.14),transparent_32%),linear-gradient(135deg,rgba(10,15,25,.98),rgba(15,23,42,.94))] p-6 shadow-[0_30px_80px_rgba(0,0,0,.42)] backdrop-blur-xl md:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent,rgba(255,255,255,.06),transparent)] opacity-60" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/65 shadow-[0_10px_24px_rgba(0,0,0,.18)]">Quản lý hạng khách hàng</div>
            <h1 className="mt-4 text-3xl font-black uppercase tracking-[0.04em] text-white md:text-5xl">Chỉnh hạng</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65 md:text-base">Tạo, chỉnh sửa và xoá các hạng khách hàng cùng mức chi tiêu, giảm giá tương ứng.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo mã hoặc tên hạng..." className="h-12 rounded-full border border-white/10 bg-white/6 px-4 text-white outline-none placeholder:text-white/35" />
            <button type="button" onClick={openCreate} className="h-12 rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-600 px-5 text-sm font-semibold text-white shadow-[0_16px_40px_rgba(168,85,247,.28)] transition hover:-translate-y-0.5">+ Thêm hạng</button>
          </div>
        </div>
      </section>

      {message ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</div> : null}

      <section className="overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(8,15,28,.92),rgba(10,17,32,.86))] shadow-[0_28px_80px_rgba(0,0,0,.34)] backdrop-blur-xl">
        <div className="grid grid-cols-[0.8fr_1fr_1.4fr_1.2fr_1fr_1.3fr] border-b border-white/10 bg-white/[0.06] px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
          <div className="text-center">Mã</div>
          <div className="text-center">Hạng</div>
          <div className="text-center">Khoảng chi tiêu</div>
          <div className="text-center">Giảm giá</div>
          <div className="text-center">Từ</div>
          <div className="text-right">Thao tác</div>
        </div>
        <div className="divide-y divide-white/10">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => <div key={idx} className="grid grid-cols-[0.8fr_1fr_1.4fr_1.2fr_1fr_1.3fr] gap-0 px-5 py-5 text-white/60"><div className="h-10 rounded-2xl bg-white/5" /><div className="h-10 rounded-2xl bg-white/5" /><div className="h-10 rounded-2xl bg-white/5" /><div className="h-10 rounded-2xl bg-white/5" /><div className="h-10 rounded-2xl bg-white/5" /><div className="h-10 rounded-2xl bg-white/5" /></div>)
          ) : filtered.length ? filtered.map((item) => (
            <div key={item.id} className="grid grid-cols-[0.8fr_1fr_1.4fr_1.2fr_1fr_1.3fr] items-center px-5 py-4 transition hover:bg-white/5">
              <div className="text-center text-sm font-semibold text-white/80">{item.rank_code}</div>
              <div className="flex justify-center"><RankBadge name={item.rank_name} /></div>
              <div className="text-center text-sm text-white/75">{formatMoney(item.min_spent)} - {formatMoney(item.max_spent)}</div>
              <div className="text-center text-sm font-semibold text-emerald-200">{item.discount_percent}%</div>
              <div className="text-center text-sm text-white/70">{item.min_spent === 0 ? 'Mặc định' : 'Tuỳ chọn'}</div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => openEdit(item)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/6 text-white/80 transition hover:bg-white/12">✎</button>
                <button type="button" onClick={() => setConfirm(item)} className="grid h-10 w-10 place-items-center rounded-full border border-rose-400/15 bg-rose-500/10 text-rose-200 transition hover:bg-rose-500/20">🗑</button>
              </div>
            </div>
          )) : <div className="px-5 py-16 text-center text-white/55">Không có hạng khách hàng.</div>}
        </div>
      </section>

      <Modal open={editorOpen} title={form.id ? 'Chỉnh sửa hạng khách hàng' : 'Thêm hạng khách hàng'} onClose={() => setEditorOpen(false)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="grid gap-2"><span className="text-sm text-white/70">Mã hạng</span><input value={form.rank_code} onChange={handleChange('rank_code')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" placeholder="bronze" /></label>
          <label className="grid gap-2"><span className="text-sm text-white/70">Tên hạng</span><input value={form.rank_name} onChange={handleChange('rank_name')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" placeholder="Bronze" /></label>
          <label className="grid gap-2"><span className="text-sm text-white/70">Chi tiêu tối thiểu</span><input type="number" value={form.min_spent} onChange={handleChange('min_spent')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></label>
          <label className="grid gap-2"><span className="text-sm text-white/70">Chi tiêu tối đa</span><input type="number" value={form.max_spent} onChange={handleChange('max_spent')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" placeholder="Để trống nếu không giới hạn" /></label>
          <label className="grid gap-2 md:col-span-2"><span className="text-sm text-white/70">Giảm giá (%)</span><input type="number" value={form.discount_percent} onChange={handleChange('discount_percent')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></label>
          <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
            <button type="button" className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white/80" onClick={() => setEditorOpen(false)}>Huỷ</button>
            <button type="submit" disabled={saving} className="rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Đang lưu...' : 'Lưu hạng'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirm)}
        title={`Xoá hạng ${confirm?.rank_name || ''}`}
        description="Hành động này sẽ xoá hạng khách hàng khỏi hệ thống. Bạn có chắc chắn muốn tiếp tục?"
        onCancel={() => setConfirm(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
