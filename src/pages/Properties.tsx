// صفحة تصفّح العقارات — كل الفلاتر محفوظة في رابط الصفحة (?listingType=sale&district=...) فتكون قابلة للمشاركة
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Home, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { api, errText } from '@/lib/api';
import { PropertyCard } from '@/components/PropertyCard';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { ActiveChips, ResultBar } from '@/components/filters';
import { FilterPanel, PRICE_CFG, type Patch } from '@/components/browse/FilterPanel';
import { useToggleFavorite } from '@/components/browse/hooks';
import { usePrefs } from '@/providers/prefs';
import { nameOf, useMeta } from '@/providers/meta';
import { useAuth } from '@/providers/auth';
import { cn } from '@/lib/utils';
import type { Property } from '@/lib/types';

type ListRes = { items: Property[]; page: number; pageSize: number; total: number };
const PAGE_SIZE = 12;
const FILTER_KEYS = ['listingType', 'propertyType', 'usage', 'district', 'minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'amenity', 'maxMinInvestment', 'minArea', 'maxArea', 'q'];

export default function Properties() {
  const { t, lang, num, money, L } = usePrefs();
  const meta = useMeta();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(false);

  // تحديث الرابط: replace حتى لا نملأ سجل المتصفح، ونرجع للصفحة 1 مع كل تغيير فلتر
  const update = useCallback((patch: Patch) => {
    setParams((old) => {
      const n = new URLSearchParams(old);
      for (const [k, v] of Object.entries(patch)) (v == null || v === '' ? n.delete(k) : n.set(k, v));
      if (!('page' in patch)) n.delete('page');
      // السعر له سلّم مختلف لكل نوع إعلان، فنصفّره عند تغيير النوع
      if ('listingType' in patch && patch.listingType !== old.get('listingType')) { n.delete('minPrice'); n.delete('maxPrice'); n.delete('maxMinInvestment'); }
      return n;
    }, { replace: true });
  }, [setParams]);
  const reset = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort') ?? 'newest';
  const qs = useMemo(() => {
    const n = new URLSearchParams();
    for (const k of [...FILTER_KEYS, 'sort']) { const v = params.get(k); if (v) n.set(k, v); }
    n.set('page', String(page));
    n.set('pageSize', String(PAGE_SIZE));
    return n.toString();
  }, [params, page]);

  // نجلب مباشرة (لا useApi) كي نُبقي النتائج السابقة ظاهرة أثناء التحميل بدل وميض الهياكل
  const [data, setData] = useState<ListRes | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    api<ListRes>(`/properties?${qs}`, { signal: ctl.signal })
      .then((d) => { setData(d); setError(null); setLoading(false); })
      .catch((e) => { if (e?.name === 'AbortError') return; setError(e); setLoading(false); });
    return () => ctl.abort();
  }, [qs, user?.id, tick]);

  const applyFav = useCallback((id: string, fav: boolean) => {
    setData((d) => d && { ...d, items: d.items.map((x) => (x.id === id ? { ...x, isFavorite: fav } : x)) });
  }, []);
  const toggleFav = useToggleFavorite(applyFav);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const lt = params.get('listingType');

  // شرائح الفلاتر النشطة (قابلة للحذف)
  const chips = useMemo(() => {
    const c: { key: string; label: string; clear: Patch }[] = [];
    const get = (k: string) => params.get(k);
    if (get('q')) c.push({ key: 'q', label: `“${get('q')}”`, clear: { q: null } });
    if (get('district')) c.push({ key: 'district', label: nameOf(meta.districts, get('district'), lang), clear: { district: null } });
    if (get('propertyType')) c.push({ key: 'pt', label: nameOf(meta.propertyTypes, get('propertyType'), lang), clear: { propertyType: null } });
    if (get('usage')) c.push({ key: 'us', label: nameOf(meta.usages, get('usage'), lang), clear: { usage: null } });
    if (get('bedrooms')) c.push({ key: 'bd', label: t(`${get('bedrooms')}+ غرف`, `${get('bedrooms')}+ beds`), clear: { bedrooms: null } });
    if (get('bathrooms')) c.push({ key: 'ba', label: t(`${get('bathrooms')}+ دورات مياه`, `${get('bathrooms')}+ baths`), clear: { bathrooms: null } });
    const am = (get('amenity') ?? '').split(',').filter(Boolean);
    for (const a of am) c.push({ key: `am-${a}`, label: nameOf(meta.amenities, a, lang), clear: { amenity: am.filter((x) => x !== a).join(',') || null } });
    if (get('minArea') || get('maxArea')) c.push({ key: 'ar', label: [t('المساحة', 'Area'), get('minArea') && `${t('من', 'from')} ${get('minArea')}`, get('maxArea') && `${t('إلى', 'to')} ${get('maxArea')}`, t('م²', 'm²')].filter(Boolean).join(' '), clear: { minArea: null, maxArea: null } });
    if (get('minPrice') || get('maxPrice')) {
      const lo = Number(get('minPrice') ?? 0), hi = get('maxPrice');
      c.push({ key: 'pr', label: hi ? `${money(lo)} – ${money(Number(hi))}` : `${t('من', 'From')} ${money(lo)}`, clear: { minPrice: null, maxPrice: null } });
    }
    if (get('maxMinInvestment')) c.push({ key: 'mi', label: t(`حد أدنى ≤ ${money(Number(get('maxMinInvestment')))}`, `Min ≤ ${money(Number(get('maxMinInvestment')))}`), clear: { maxMinInvestment: null } });
    return c;
  }, [params, meta, lang, money, t]);

  const tabs = [
    { id: '', ar: 'الكل', en: 'All' },
    { id: 'sale', ar: 'بيع', en: 'Sale' },
    { id: 'rent', ar: 'إيجار', en: 'Rent' },
    { id: 'invest', ar: 'استثمار', en: 'Invest' },
  ];

  return (
    <div>
      {/* شريط العنوان */}
      <section className="dark relative overflow-hidden pb-10 pt-32 text-ink md:pb-14 md:pt-40">
        <img src="/img/bg-jeddah.jpg" alt="" className="kenburns absolute inset-0 size-full object-cover" />
        <div className="page-fade absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <span className="eyebrow-line text-2xl font-bold text-brand-text [&::after]:hidden">{t('تصفّح', 'Explore')}</span>
          <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">{t('تصفّح عقارات جدة', 'Browse Jeddah properties')}</h1>
          <p className="mt-3 flex items-center gap-2 text-base text-muted">
            <span className="num rounded-sm bg-brand px-3 py-0.5 text-sm font-bold text-on-brand" aria-live="polite">{data ? num(total) : '…'}</span>
            {t('عقار متاح للأفراد في جدة', 'properties available from individuals in Jeddah')}
          </p>
          <div role="tablist" aria-label={t('نوع الإعلان', 'Listing type')} className="mt-7 flex w-full gap-1 rounded-sm sm:inline-flex sm:w-auto border border-line bg-surface/80 p-1 backdrop-blur">
            {tabs.map((x) => {
              const on = (lt ?? '') === x.id;
              return (
                <button key={x.id} role="tab" aria-selected={on} onClick={() => update({ listingType: x.id || null })}
                  className={cn('relative h-11 min-w-0 flex-1 rounded-sm px-2 text-sm sm:flex-none sm:px-5 font-semibold transition-colors', on ? 'text-on-brand' : 'text-muted hover:text-ink')}>
                  {on && <motion.span layoutId="browse-tab" className="absolute inset-0 rounded-sm bg-brand" transition={{ type: 'spring', damping: 28, stiffness: 340 }} />}
                  <span className="relative">{t(x.ar, x.en)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[19.5rem_minmax(0,1fr)] lg:py-12">
        {/* الشريط الجانبي */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-card">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-bold"><SlidersHorizontal className="size-5 text-brand-text" />{t('الفلاتر', 'Filters')}</h2>
            <FilterPanel params={params} update={update} reset={reset} />
          </div>
        </aside>

        <section className="min-w-0" aria-busy={loading}>
          <ResultBar count={data ? total : null} sort={sort} onSort={(v) => update({ sort: v === 'newest' ? null : v })} options={[
            { id: 'newest', label: t('الأحدث', 'Newest'), why: t('مرتبة حسب تاريخ نشر الإعلان، الأحدث أولاً', 'By publish date, newest first') },
            { id: 'price_asc', label: t('السعر: الأقل أولاً', 'Price: low to high'), why: t('مرتبة حسب السعر المعلن تصاعدياً', 'By listed price, ascending') },
            { id: 'price_desc', label: t('السعر: الأعلى أولاً', 'Price: high to low'), why: t('مرتبة حسب السعر المعلن تنازلياً', 'By listed price, descending') },
            { id: 'area_desc', label: t('المساحة: الأكبر أولاً', 'Area: largest first'), why: t('مرتبة حسب المساحة بالمتر المربع', 'By area in square metres') },
          ]}>
            <Button variant="outline" className="lg:hidden" onClick={() => setSheet(true)}>
              <SlidersHorizontal className="size-4" />{t('الفلاتر', 'Filters')}
              {chips.length > 0 && <span className="num grid size-5 place-items-center rounded-sm bg-brand text-xs text-on-brand">{chips.length}</span>}
            </Button>
          </ResultBar>

          <div className="mt-4 empty:hidden"><ActiveChips items={chips.map((c) => ({ key: c.key, label: c.label, clear: () => update(c.clear) }))} onClearAll={reset} /></div>

          <div className={cn('mt-6 transition-opacity duration-200', loading && data && 'opacity-50')}>
            {error && !data ? (
              <EmptyState icon={<Home className="size-6" />} title={t('تعذّر تحميل العقارات', 'Could not load properties')} text={errText(error, lang)}
                action={<Button onClick={() => setTick((x) => x + 1)}>{t('إعادة المحاولة', 'Try again')}</Button>} />
            ) : !data ? (
              <Grid>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[26rem] w-full rounded-lg" />)}</Grid>
            ) : data.items.length === 0 ? (
              <div className="space-y-4">
                <EmptyState icon={<Home className="size-6" />} title={t('لا توجد عقارات مطابقة', 'No matching properties')}
                  text={t('احذف فلتراً من الاقتراحات أو امسح الكل.', 'Remove one of the suggested filters, or clear all.')}
                  action={<Button onClick={reset}><RotateCcw className="size-4" />{t('إعادة ضبط الفلاتر', 'Reset filters')}</Button>} />
                <Suggestions qs={qs} chips={chips} onApply={update} />
              </div>
            ) : (
              <Grid>
                {data.items.map((p, i) => (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: Math.min(i, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }}>
                    <PropertyCard p={p} onFavorite={toggleFav} />
                  </motion.div>
                ))}
              </Grid>
            )}
          </div>

          {data && pages > 1 && <Pagination page={page} pages={pages} onGo={(n) => { update({ page: n === 1 ? null : String(n) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
        </section>
      </div>

      {/* ورقة الفلاتر للجوال */}
      <AnimatePresence>
        {sheet && (
          <Sheet onClose={() => setSheet(false)} title={t('الفلاتر', 'Filters')}
            footer={<Button className="w-full" size="lg" onClick={() => setSheet(false)}>{t(`عرض ${num(total)} نتيجة`, `Show ${num(total)} results`)}</Button>}>
            <FilterPanel params={params} update={update} reset={reset} />
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

// عند خلو النتائج: نحسب كم نتيجة تظهر لو حُذف كل فلتر على حدة
type Chip = { key: string; label: string; clear: Patch };
function Suggestions({ qs, chips, onApply }: { qs: string; chips: Chip[]; onApply: (p: Patch) => void }) {
  const { t, num } = usePrefs();
  const [found, setFound] = useState<(Chip & { total: number })[]>([]);
  const id = qs + chips.map((c) => c.key).join();
  useEffect(() => {
    let alive = true;
    setFound([]);
    Promise.all(chips.map(async (c) => {
      const n = new URLSearchParams(qs);
      for (const [k, v] of Object.entries(c.clear)) (v == null ? n.delete(k) : n.set(k, v));
      n.set('page', '1'); n.set('pageSize', '1');
      return { ...c, total: (await api<ListRes>(`/properties?${n}`)).total };
    })).then((all) => { if (alive) setFound(all.filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 3)); }).catch(() => {});
    return () => { alive = false; };
  }, [id]);
  if (!found.length) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {found.map((f) => <li key={f.key}><Button variant="outline" onClick={() => onApply(f.clear)}><X className="size-4" />{t(`احذف «${f.label}» ← ${num(f.total)} نتيجة`, `Remove “${f.label}” → ${num(f.total)} results`)}</Button></li>)}
    </ul>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">{children}</div>;
}

function Pagination({ page, pages, onGo }: { page: number; pages: number; onGo: (n: number) => void }) {
  const { t, num } = usePrefs();
  // أرقام الصفحات مع نقاط ... عند الطول
  const list: (number | '…')[] = [];
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) list.push(i); else if (list[list.length - 1] !== '…') list.push('…');
  const base = 'grid h-11 min-w-11 place-items-center rounded-sm border border-line bg-surface px-3 text-sm font-semibold transition hover:border-brand/60 disabled:pointer-events-none disabled:opacity-40';
  return (
    <nav aria-label={t('التنقّل بين الصفحات', 'Pagination')} className="mt-10 flex flex-wrap items-center justify-center gap-2">
      <button className={cn(base, 'gap-1.5 px-4')} disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label={t('السابق', 'Previous')}>
        <span className="flex items-center gap-1.5"><ChevronRight className="size-4 rtl:rotate-180" /><span className="hidden sm:inline">{t('السابق', 'Previous')}</span></span>
      </button>
      {list.map((n, i) => n === '…' ? <span key={`e${i}`} className="px-1 text-muted">…</span> : (
        <button key={n} onClick={() => onGo(n)} aria-current={n === page ? 'page' : undefined} aria-label={`${t('صفحة', 'Page')} ${n}`}
          className={cn(base, 'num', n === page && 'border-brand bg-brand text-on-brand hover:border-brand')}>{num(n)}</button>
      ))}
      <button className={cn(base, 'px-4')} disabled={page >= pages} onClick={() => onGo(page + 1)} aria-label={t('التالي', 'Next')}>
        <span className="flex items-center gap-1.5"><span className="hidden sm:inline">{t('التالي', 'Next')}</span><ChevronLeft className="size-4 rtl:rotate-180" /></span>
      </button>
    </nav>
  );
}

// ورقة سفلية تنزلق من الأسفل (للجوال)
function Sheet({ children, footer, title, onClose }: { children: React.ReactNode; footer: React.ReactNode; title: string; onClose: () => void }) {
  const { t } = usePrefs();
  useEffect(() => {
    const fn = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', fn);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', fn); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[90] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-deep/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div role="dialog" aria-modal="true" aria-label={title}
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col rounded-t-3xl border border-line bg-surface shadow-card">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label={t('إغلاق', 'Close')} className="grid size-11 place-items-center rounded-sm hover:bg-surface-2"><X className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        <div className="border-t border-line p-4">{footer}</div>
      </motion.div>
    </motion.div>
  );
}
