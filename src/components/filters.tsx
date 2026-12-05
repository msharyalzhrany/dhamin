// أدوات الفلترة الموحدة لكل صفحات القوائم: حالة في رابط الصفحة، قائمة أحياء ببحث، شرائح، وعدد النتائج وسبب الترتيب
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, RotateCcw, Search, X } from 'lucide-react';
import { Select } from '@/components/ui/field';
import { nameOf, useMeta } from '@/providers/meta';
import { usePrefs } from '@/providers/prefs';
import { cn } from '@/lib/utils';

export type Patch = Record<string, string | null>;

/** الفلاتر محفوظة في الرابط: تبقى بعد الرجوع وتقبل المشاركة */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const update = useCallback((patch: Patch) => setParams((old) => {
    const n = new URLSearchParams(old);
    for (const [k, v] of Object.entries(patch)) (v == null || v === '' ? n.delete(k) : n.set(k, v));
    return n;
  }, { replace: true }), [setParams]);
  const clear = useCallback((keys: string[]) => update(Object.fromEntries(keys.map((k) => [k, null]))), [update]);
  return { params, update, clear };
}

/** توحيد الحروف العربية حتى يطابق البحث «الاندلس» و«الأندلس» */
export const fold = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();

/** قائمة الأحياء: بحث داخلها، والأكثر استخداماً أولاً حسب counts */
export function DistrictPicker({ value, onChange, counts }: { value: string; onChange: (id: string) => void; counts?: Record<string, number> }) {
  const { t, lang, num } = usePrefs();
  const meta = useMeta();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);

  const needle = fold(q);
  const found = meta.districts.filter((d) => !needle || fold(d.ar).includes(needle) || d.en.toLowerCase().includes(needle));
  const top = !needle && counts ? found.filter((d) => counts[d.id]).sort((a, b) => counts[b.id] - counts[a.id]).slice(0, 5) : [];
  const rest = found.filter((d) => !top.includes(d));
  const pick = (id: string) => { onChange(id); setOpen(false); setQ(''); };

  const option = (id: string, label: string) => (
    <li key={id || 'all'}>
      <button type="button" role="option" aria-selected={value === id} onClick={() => pick(id)}
        className={cn('flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-start text-sm hover:bg-surface-2 focus-visible:bg-surface-2', value === id && 'font-bold text-brand-text')}>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {!!counts?.[id] && <span className="num text-xs text-muted">{num(counts[id])}</span>}
        {value === id && <Check className="size-4 shrink-0" />}
      </button>
    </li>
  );

  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-full items-center gap-2 rounded-xl border border-line bg-surface px-4 text-start text-sm outline-none transition focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/20">
        <span className="min-w-0 flex-1 truncate">{value ? nameOf(meta.districts, value, lang) : t('كل أحياء جدة', 'All Jeddah districts')}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1.5 min-w-60 rounded-xl border border-line bg-surface p-2 shadow-card">
          <label className="relative mb-1.5 block">
            <span className="sr-only">{t('ابحث عن حي', 'Search districts')}</span>
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('اكتب اسم الحي…', 'Type a district…')}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) pick(found[0].id); } }}
              className="h-10 w-full rounded-lg border border-line bg-surface ps-9 pe-3 text-sm outline-none focus:border-brand" />
          </label>
          <ul id={listId} role="listbox" aria-label={t('الأحياء', 'Districts')} className="max-h-64 overflow-y-auto">
            {!needle && option('', t('كل أحياء جدة', 'All Jeddah districts'))}
            {top.length > 0 && <li className="px-3 pb-1 pt-2 text-xs font-bold text-muted" role="presentation">{t('الأكثر إعلانات', 'Most listed')}</li>}
            {top.map((d) => option(d.id, d[lang]))}
            {top.length > 0 && <li className="px-3 pb-1 pt-2 text-xs font-bold text-muted" role="presentation">{t('كل الأحياء', 'All districts')}</li>}
            {rest.map((d) => option(d.id, d[lang]))}
            {!found.length && <li className="px-3 py-3 text-sm text-muted">{t('لا يوجد حي بهذا الاسم', 'No district by that name')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cn('relative block', className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-line bg-surface ps-10 pe-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/20" />
    </label>
  );
}

export type ActiveFilter = { key: string; label: string; clear: () => void };

export function ActiveChips({ items, onClearAll }: { items: ActiveFilter[]; onClearAll: () => void }) {
  const { t } = usePrefs();
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label={t('الفلاتر النشطة', 'Active filters')}>
      {items.map((c) => (
        <li key={c.key}>
          <button type="button" onClick={c.clear} aria-label={`${t('إزالة', 'Remove')} ${c.label}`}
            className="num flex min-h-9 items-center gap-1.5 rounded-sm bg-brand-soft py-1.5 pe-2.5 ps-3.5 text-sm font-medium text-brand-text transition hover:brightness-95">
            {c.label}<X className="size-3.5" />
          </button>
        </li>
      ))}
      <li><button type="button" onClick={onClearAll} className="flex min-h-9 items-center gap-1.5 rounded-sm px-3 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"><RotateCcw className="size-3.5" />{t('مسح الكل', 'Clear all')}</button></li>
    </ul>
  );
}

export type SortOption = { id: string; label: string; why: string };

/** عدد النتائج + قائمة الترتيب + سطر يشرح على أي أساس رُتبت */
export function ResultBar({ count, sort, options, onSort, children }: { count: number | null; sort: string; options: SortOption[]; onSort: (id: string) => void; children?: React.ReactNode }) {
  const { t, num } = usePrefs();
  const current = options.find((o) => o.id === sort) ?? options[0];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <p className="text-sm text-muted" aria-live="polite">
          {count == null ? t('جاري التحميل…', 'Loading…') : <><span className="num font-bold text-ink">{num(count)}</span> {t('نتيجة', 'results')}</>}
        </p>
        <label className="ms-auto flex items-center gap-2 text-sm">
          <span className="hidden text-muted sm:inline">{t('الترتيب', 'Sort')}</span>
          <Select value={current.id} onChange={(e) => onSort(e.target.value)} className="h-11 min-w-44 text-sm" aria-label={t('الترتيب', 'Sort')}>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>
        </label>
      </div>
      <p className="mt-1.5 text-end text-xs text-muted">{current.why}</p>
    </div>
  );
}
