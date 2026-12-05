// نظرة عامة للأدمن: بطاقات أرقام، نشاط آخر 14 يوماً، وتوزيع الصفقات والإعلانات.
// كل رسم سلسلة واحدة بلون واحد، والقيم مكتوبة نصاً (لا تعتمد على اللون).
import { useState, type ReactNode } from 'react';
import { Building2, Flag, Handshake, Heart, LifeBuoy, MessageSquare, Users, UserCheck, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { usePrefs } from '@/providers/prefs';
import { useMeta, nameOf } from '@/providers/meta';
import { cn } from '@/lib/utils';
import type { DealStatus } from '@/lib/types';
import { StatusChip } from '@/components/deals/shared';
import { Avatar } from '@/components/Avatar';
import type { AdminDeal, AdminUser } from '@/pages/app/Admin';
import type { AdminSection } from './AdminShell';

type Day = { date: string; n: number };
type Group = { key: string; n: number }[];
export type Stats = {
  series: { users: Day[]; listings: Day[]; views: Day[] };
  dealsByStatus: Group; listingsByType: Group; topDistricts: Group;
  activeListings: number; openReports: number; openTickets: number; pendingAdvisors: number; favorites: number; completedDeals: number; completedValue: number;
};

const card = 'rounded-3xl border border-line bg-surface p-5 shadow-card';

type Props = { stats: Stats; counts: Record<string, number>; users: AdminUser[]; deals: AdminDeal[]; who: (id: string) => string; onGo: (s: AdminSection) => void };

export function Overview({ stats: s, counts, users, deals, who, onGo }: Props) {
  const { t, lang, num, money, ago } = usePrefs();
  const meta = useMeta();
  const last7 = (d: Day[]) => d.slice(-7).reduce((a, x) => a + x.n, 0);
  const tiles: { icon: typeof Users; label: string; value: string; sub: string }[] = [
    { icon: Users, label: t('المستخدمون', 'Users'), value: num(counts.users), sub: t(`${num(last7(s.series.users))} جديد خلال 7 أيام`, `${num(last7(s.series.users))} new in 7 days`) },
    { icon: Building2, label: t('الإعلانات', 'Listings'), value: num(counts.properties), sub: t(`${num(s.activeListings)} نشط`, `${num(s.activeListings)} active`) },
    { icon: Handshake, label: t('الصفقات', 'Deals'), value: num(counts.deals), sub: t(`${num(s.completedDeals)} مكتملة`, `${num(s.completedDeals)} completed`) },
    { icon: Wallet, label: t('قيمة المكتمل', 'Completed value'), value: money(s.completedValue), sub: t('مجموع الصفقات المكتملة', 'Sum of completed deals') },
    { icon: MessageSquare, label: t('الرسائل', 'Messages'), value: num(counts.messages), sub: t(`عدد المحادثات: ${num(counts.conversations)}`, `Chats: ${num(counts.conversations)}`) },
    { icon: LifeBuoy, label: t('تذاكر مفتوحة', 'Open tickets'), value: num(s.openTickets), sub: t(`كل التذاكر: ${num(counts.tickets)}`, `All tickets: ${num(counts.tickets)}`) },
    { icon: UserCheck, label: t('طلبات مستشارين', 'Advisor requests'), value: num(s.pendingAdvisors), sub: t('بانتظار المراجعة', 'Awaiting review') },
    { icon: Heart, label: t('المفضلة', 'Saves'), value: num(s.favorites), sub: t('إعلانات حفظها الأعضاء', 'Listings saved by members') },
  ];

  return (
    <div className="space-y-5">
      {/* البلاغات أولاً: هي ما يحتاج تصرفاً */}
      <button type="button" onClick={() => onGo('reports')} className={cn('flex w-full items-center gap-4 rounded-3xl border p-5 text-start shadow-card transition hover:brightness-105', s.openReports ? 'border-red-600/60 bg-red-600/10' : 'border-line bg-surface')}>
        <span className={cn('grid size-14 shrink-0 place-items-center rounded-2xl text-white', s.openReports ? 'bg-red-600' : 'bg-emerald-600')}><Flag className="size-7" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-bold">{s.openReports ? t(`بلاغات تنتظرك: ${num(s.openReports)}`, `Reports waiting: ${num(s.openReports)}`) : t('لا بلاغات مفتوحة', 'No open reports')}</span>
          <span className="block text-sm text-muted">{t(`إجمالي البلاغات: ${num(counts.reports)}`, `Total reports: ${num(counts.reports)}`)}</span>
        </span>
        <span className="text-sm font-semibold text-brand-text underline underline-offset-4">{t('راجعها', 'Review')}</span>
      </button>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((x, i) => (
          <motion.div key={x.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <p className="flex items-center gap-2 text-sm font-semibold text-muted"><x.icon className="size-4 text-brand-text" />{x.label}</p>
            <p className="num mt-2 break-words text-2xl font-bold md:text-3xl">{x.value}</p>
            <p className="mt-1 text-xs text-muted">{x.sub}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Columns title={t('مستخدمون جدد', 'New users')} data={s.series.users} />
        <Columns title={t('إعلانات جديدة', 'New listings')} data={s.series.listings} />
        <Columns title={t('مشاهدات الإعلانات', 'Listing views')} data={s.series.views} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Bars title={t('الصفقات حسب الحالة', 'Deals by status')} rows={s.dealsByStatus} label={(k) => <StatusChip status={k as DealStatus} />} />
        <Bars title={t('الإعلانات النشطة حسب النوع', 'Active listings by type')} rows={s.listingsByType} label={(k) => nameOf(meta.listingTypes, k, lang)} />
        <Bars title={t('أكثر الأحياء إعلانات', 'Top districts')} rows={s.topDistricts} label={(k) => nameOf(meta.districts, k, lang)} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Recent title={t('أحدث المسجّلين', 'Newest users')} onAll={() => onGo('users')} all={t('كل المستخدمين', 'All users')}>
          {users.slice(0, 5).map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-3">
              <Avatar name={u.name} className="size-10" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{u.name}</p><p className="truncate text-xs text-muted" dir="ltr">{u.email}</p></div>
              <span className="text-xs text-muted">{ago(u.createdAt)}</span>
            </li>
          ))}
        </Recent>
        <Recent title={t('أحدث الصفقات', 'Latest deals')} onAll={() => onGo('deals')} all={t('كل الصفقات', 'All deals')}>
          {deals.slice(0, 5).map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{who(d.ownerId)} ← {who(d.counterpartyId)}</p><p className="num text-xs text-muted">{money(d.agreedPrice)}</p></div>
              <StatusChip status={d.status} />
            </li>
          ))}
          {!deals.length && <li className="py-3 text-sm text-muted">—</li>}
        </Recent>
      </div>
    </div>
  );
}

function Recent({ title, all, onAll, children }: { title: string; all: string; onAll: () => void; children: ReactNode }) {
  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold">{title}</h3><button type="button" onClick={onAll} className="text-sm font-semibold text-brand-text underline underline-offset-4">{all}</button></div>
      <ul className="mt-2 divide-y divide-line">{children}</ul>
    </section>
  );
}

function Columns({ title, data }: { title: string; data: Day[] }) {
  const { t, num, date } = usePrefs();
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  const day = (d: string) => date(`${d}T12:00:00`, { month: 'short', day: 'numeric', calendar: 'gregory' });
  const sel = at == null ? null : data[at];
  return (
    <section className={card}>
      <h3 className="text-sm font-bold">{title}</h3>
      <p className="mt-1 min-h-10 text-sm text-muted" aria-live="polite">
        <span className="num text-2xl font-bold text-ink">{num(sel ? sel.n : total)}</span> {sel ? day(sel.date) : t('خلال 14 يوماً', 'in 14 days')}
      </p>
      <div className="mt-3 flex h-24 items-end gap-0.5 border-b border-line" dir="ltr" onMouseLeave={() => setAt(null)}>
        {data.map((d, i) => (
          <button key={d.date} type="button" aria-label={`${day(d.date)}: ${num(d.n)}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="flex h-full flex-1 items-end">
            <span className={cn('block w-full rounded-t bg-brand transition-opacity', at != null && at !== i && 'opacity-40')} style={{ height: d.n ? `${Math.max(6, (d.n / max) * 100)}%` : 2 }} />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted" dir="ltr"><span>{day(data[0].date)}</span><span>{day(data[data.length - 1].date)}</span></div>
    </section>
  );
}

function Bars({ title, rows, label }: { title: string; rows: Group; label: (k: string) => ReactNode }) {
  const { num } = usePrefs();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className={card}>
      <h3 className="mb-4 text-sm font-bold">{title}</h3>
      {!rows.length && <p className="text-sm text-muted">—</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="mb-1 flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">{label(r.key)}</span><span className="num font-bold">{num(r.n)}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2"><motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${(r.n / max) * 100}%` }} transition={{ duration: 0.6 }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
