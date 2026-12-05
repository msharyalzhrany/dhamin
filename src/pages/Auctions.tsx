// المزادات: قائمة المزادات الجارية والمنتهية، مع إنشاء مزاد للمستخدم المسجّل
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gavel, ShieldCheck, Timer, TrendingUp } from 'lucide-react';
import { AuctionCard, CreateAuctionModal, type Auction } from '@/components/auctions';
import { Reveal } from '@/components/Reveal';
import { Button } from '@/components/ui/button';
import { Chip, EmptyState, Skeleton } from '@/components/ui/misc';
import { useApi } from '@/lib/useApi';
import { ActiveChips, DistrictPicker, fold, ResultBar, SearchBox, useUrlFilters, type ActiveFilter } from '@/components/filters';
import { Select } from '@/components/ui/field';
import { nameOf, useMeta } from '@/providers/meta';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';

export default function Auctions() {
  const { t, num, money, lang } = usePrefs();
  const meta = useMeta();
  const { params, update, clear } = useUrlFilters();
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading, reload } = useApi<{ items: Auction[] }>('/auctions', { poll: 15000 });
  const show = params.get('status') === 'ended' ? 'ended' : 'live';
  const q = params.get('q') ?? '', district = params.get('district') ?? '', type = params.get('type') ?? '', max = params.get('max') ?? '';
  const sort = params.get('sort') ?? 'time';
  const [create, setCreate] = useState(false);
  const items = data?.items ?? [];
  const liveCount = items.filter((a) => a.status === 'live').length;
  const inStatus = items.filter((a) => a.status === show);
  const counts: Record<string, number> = {};
  for (const a of inStatus) counts[a.property.district] = (counts[a.property.district] ?? 0) + 1;
  const needle = fold(q);
  const shown = inStatus
    .filter((a) => (!district || a.property.district === district) && (!type || a.property.propertyType === type) && (!max || a.currentPrice <= Number(max))
      && (!needle || fold(`${a.property.title} ${nameOf(meta.districts, a.property.district, lang)}`).includes(needle)))
    .sort((a, b) => sort === 'price_asc' ? a.currentPrice - b.currentPrice : sort === 'price_desc' ? b.currentPrice - a.currentPrice : sort === 'bids' ? b.bidsCount - a.bidsCount
      : show === 'live' ? Date.parse(a.endsAt) - Date.parse(b.endsAt) : Date.parse(b.endsAt) - Date.parse(a.endsAt));
  const keys = ['q', 'district', 'type', 'max'];
  const chips: ActiveFilter[] = [
    ...(q ? [{ key: 'q', label: `“${q}”`, clear: () => update({ q: null }) }] : []),
    ...(district ? [{ key: 'district', label: nameOf(meta.districts, district, lang), clear: () => update({ district: null }) }] : []),
    ...(type ? [{ key: 'type', label: nameOf(meta.propertyTypes, type, lang), clear: () => update({ type: null }) }] : []),
    ...(max ? [{ key: 'max', label: `${t('حتى', 'Up to')} ${money(Number(max))}`, clear: () => update({ max: null }) }] : []),
  ];
  const feats = [
    { i: Timer, ar: 'مدة محددة وعدّاد حي لكل مزاد', en: 'Timed, with a live countdown' },
    { i: TrendingUp, ar: 'كل مزايدة تظهر للجميع مباشرة', en: 'Every bid is visible to everyone' },
    { i: ShieldCheck, ar: 'يكتمل البيع بعقد مختوم وتوقيع إلكتروني', en: 'Sale completes with a sealed, e-signed contract' },
  ];
  return (
    <div>
      <section className="dark relative overflow-hidden pb-14 pt-32 text-ink md:pb-20 md:pt-40">
        <img src="/img/bg-skyline.jpg" alt="" className="kenburns absolute inset-0 size-full object-cover" />
        <div className="page-fade absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <p className="eyebrow-line text-2xl font-bold text-brand-text [&::after]:hidden">{t('مزادات ضامن', 'Dhamin Auctions')}</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">{t('زايد على عقارك القادم بشفافية كاملة', 'Bid on your next property, fully in the open')}</h1>
            <ul className="mt-6 space-y-2.5">
              {feats.map(({ i: I, ar, en }) => <li key={en} className="flex items-center gap-2.5 font-medium"><I className="size-5 shrink-0 text-brand-text" />{t(ar, en)}</li>)}
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => (user ? setCreate(true) : nav('/login?next=/auctions'))}><Gavel className="size-4" />{t('أنشئ مزاداً', 'Create an auction')}</Button>
              <p className="rounded-lg border border-line bg-surface/90 px-4 py-3 text-sm font-medium backdrop-blur"><span className="num font-bold text-brand-text">{num(liveCount)}</span> {t('مزاد جاري الآن', 'live now')}</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex gap-2" role="group" aria-label={t('حالة المزاد', 'Auction status')}>
          <Chip active={show === 'live'} onClick={() => update({ status: null })}>{t('الجارية', 'Live')}</Chip>
          <Chip active={show === 'ended'} onClick={() => update({ status: 'ended' })}>{t('المنتهية', 'Ended')}</Chip>
        </div>
        <div className="mb-6 space-y-4">
          <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
            <SearchBox value={q} onChange={(v) => update({ q: v || null })} placeholder={t('ابحث بالاسم أو الحي', 'Search by title or district')} />
            <DistrictPicker value={district} onChange={(v) => update({ district: v || null })} counts={counts} />
            <Select value={type} onChange={(e) => update({ type: e.target.value || null })} className="h-11 text-sm" aria-label={t('نوع العقار', 'Property type')}>
              <option value="">{t('كل الأنواع', 'All types')}</option>
              {meta.propertyTypes.filter((x) => x.id === type || inStatus.some((a) => a.property.propertyType === x.id)).map((x) => <option key={x.id} value={x.id}>{x[lang]}</option>)}
            </Select>
            <Select value={max} onChange={(e) => update({ max: e.target.value || null })} className="h-11 text-sm" aria-label={t('أقصى سعر', 'Maximum price')}>
              <option value="">{t('أي سعر', 'Any price')}</option>
              {[500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000].map((v) => <option key={v} value={v}>{t('حتى', 'Up to')} {money(v)}</option>)}
            </Select>
          </div>
          <ResultBar count={data ? shown.length : null} sort={sort} onSort={(v) => update({ sort: v === 'time' ? null : v })} options={[
            { id: 'time', label: show === 'live' ? t('الأقرب انتهاءً', 'Ending soonest') : t('الأحدث انتهاءً', 'Recently ended'), why: t('مرتبة حسب وقت انتهاء المزاد', 'By auction end time') },
            { id: 'price_asc', label: t('السعر: الأقل أولاً', 'Price: low to high'), why: t('حسب أعلى مزايدة حالية، أو سعر البداية', 'By current highest bid, or starting price') },
            { id: 'price_desc', label: t('السعر: الأعلى أولاً', 'Price: high to low'), why: t('حسب أعلى مزايدة حالية، أو سعر البداية', 'By current highest bid, or starting price') },
            { id: 'bids', label: t('الأكثر مزايدة', 'Most bids'), why: t('حسب عدد المزايدات المسجلة على كل مزاد', 'By number of bids on each auction') },
          ]} />
          <ActiveChips items={chips} onClearAll={() => clear(keys)} />
        </div>
        {loading && !data ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[28rem] rounded-2xl" />)}</div>
        ) : shown.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{shown.map((a, i) => <Reveal key={a.id} delay={Math.min(i, 5) * 0.05}><AuctionCard a={a} onEnd={reload} /></Reveal>)}</div>
        ) : (
          <EmptyState icon={<Gavel className="size-6" />} title={chips.length ? t('لا مزادات مطابقة', 'No matching auctions') : show === 'live' ? t('لا توجد مزادات جارية الآن', 'No live auctions right now') : t('لا توجد مزادات منتهية', 'No ended auctions')}
            action={chips.length ? <Button onClick={() => clear(keys)}>{t('مسح الفلاتر', 'Clear filters')}</Button> : undefined} />
        )}
      </section>
      <CreateAuctionModal open={create} onClose={() => setCreate(false)} />
    </div>
  );
}
