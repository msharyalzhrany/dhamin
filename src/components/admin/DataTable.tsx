// جدول إدارة: بحث + تصفية بالحالة + صفحات. الأعمدة تُعرّف من الصفحة المستخدمة
import { useMemo, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { usePrefs } from '@/providers/prefs';
import { fold } from '@/components/filters';
import { cn } from '@/lib/utils';

export type Column<T> = { head: string; cell: (r: T) => ReactNode; className?: string };
type Props<T> = {
  rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; searchText: (r: T) => string;
  filter?: { of: (r: T) => string; options: { id: string; label: string }[] };
  actions?: (r: T) => ReactNode; note?: string;
};
const PAGE = 10;

export function DataTable<T>({ rows, columns, rowKey, searchText, filter, actions, note }: Props<T>) {
  const { t, num } = usePrefs();
  const [q, setQ] = useState('');
  const [f, setF] = useState('');
  const [page, setPage] = useState(0);
  const found = useMemo(() => rows.filter((r) => (!f || filter?.of(r) === f) && (!q.trim() || fold(searchText(r)).includes(fold(q.trim())))), [rows, q, f, filter, searchText]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = found.slice(at * PAGE, at * PAGE + PAGE);
  const chip = (id: string, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={f === id} onClick={() => { setF(id); setPage(0); }} className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold transition', f === id ? 'bg-brand text-on-brand' : 'border border-line hover:bg-surface-2')}>
      {label} <span className="num opacity-70">{num(n)}</span>
    </button>
  );
  const pager = 'grid size-10 place-items-center rounded-xl border border-line hover:bg-surface-2 disabled:opacity-40';

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      <div className="space-y-3 border-b border-line p-4">
        <label className="relative block max-w-md">
          <span className="sr-only">{t('بحث', 'Search')}</span>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder={t('ابحث…', 'Search…')} className="h-11 w-full rounded-full border border-line bg-surface-2 ps-10 pe-4 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/20" />
        </label>
        {filter && (
          <div className="flex flex-wrap gap-2">
            {chip('', t('الكل', 'All'), rows.length)}
            {filter.options.map((o) => { const n = rows.filter((r) => filter.of(r) === o.id).length; return n ? chip(o.id, o.label, n) : null; })}
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>{columns.map((c) => <th key={c.head} scope="col" className="whitespace-nowrap px-4 py-3 text-start font-bold">{c.head}</th>)}{actions && <th scope="col" className="px-4 py-3 text-end font-bold">{t('إجراءات', 'Actions')}</th>}</tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={rowKey(r)} className="border-t border-line transition-colors hover:bg-surface-2/60">
                {columns.map((c) => <td key={c.head} className={cn('whitespace-nowrap px-4 py-3 align-middle', c.className)}>{c.cell(r)}</td>)}
                {actions && <td className="whitespace-nowrap px-4 py-2 text-end">{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-10 text-center text-muted">{t('لا نتائج مطابقة', 'No matching results')}</p>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3 text-sm text-muted">
        <p>{t(`النتائج: ${num(found.length)}`, `Results: ${num(found.length)}`)}{note && ` · ${note}`}</p>
        <div className="flex items-center gap-2">
          <button type="button" className={pager} disabled={at === 0} onClick={() => setPage(at - 1)} aria-label={t('السابق', 'Previous')}><ChevronRight className="size-4 ltr:rotate-180" /></button>
          <span className="num" dir="ltr">{num(at + 1)} / {num(pages)}</span>
          <button type="button" className={pager} disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label={t('التالي', 'Next')}><ChevronLeft className="size-4 ltr:rotate-180" /></button>
        </div>
      </footer>
    </section>
  );
}
