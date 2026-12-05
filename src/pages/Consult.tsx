// الاستشارات: دليل المستشارين المعتمدين، وطلب جلسة مباشرة مع أحدهم
import { useState } from 'react';
import { BadgeCheck, MessagesSquare, Star, UserPlus } from 'lucide-react';
import { ActiveChips, fold, ResultBar, SearchBox, useUrlFilters, type ActiveFilter } from '@/components/filters';
import { Select } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { AdvisorCard, RequestModal, SPECIALTIES, type Advisor } from '@/components/consult/shared';
import { Reveal } from '@/components/Reveal';
import { LinkButton } from '@/components/ui/button';
import { Chip, EmptyState, Skeleton } from '@/components/ui/misc';
import { errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';

export default function Consult() {
  const { t, lang } = usePrefs();
  const { params, update, clear } = useUrlFilters();
  const { user } = useAuth();
  const { data, error, loading } = useApi<{ items: Advisor[] }>('/consult/advisors', { poll: 30000 });
  const [picked, setPicked] = useState<Advisor | null>(null);
  const q = params.get('q') ?? '', spec = params.get('spec') ?? '', years = params.get('years') ?? '', free = params.get('free') === '1';
  const sort = params.get('sort') ?? 'default';
  const needle = fold(q);
  const base = (data?.items ?? []).filter((a) => (!needle || fold(`${a.name} ${a.activityArea}`).includes(needle))
    && (!spec || a.specialties.includes(spec)) && (!years || a.yearsExperience >= Number(years)) && (!free || a.available));
  // الترتيب المقترح يأتي جاهزاً من الخادم
  const items = sort === 'rating' ? [...base].sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount)
    : sort === 'years' ? [...base].sort((a, b) => b.yearsExperience - a.yearsExperience) : base;
  const keys = ['q', 'spec', 'years', 'free'];
  const specName = SPECIALTIES.find((x) => x[0] === spec);
  const chips: ActiveFilter[] = [
    ...(q ? [{ key: 'q', label: `“${q}”`, clear: () => update({ q: null }) }] : []),
    ...(specName ? [{ key: 'spec', label: t(specName[1], specName[2]), clear: () => update({ spec: null }) }] : []),
    ...(years ? [{ key: 'years', label: t(`خبرة ${years}+ سنوات`, `${years}+ years`), clear: () => update({ years: null }) }] : []),
    ...(free ? [{ key: 'free', label: t('المتاحون', 'Available'), clear: () => update({ free: null }) }] : []),
  ];
  const feats = [
    { i: BadgeCheck, ar: 'رخصة وهوية يراجعها فريقنا قبل الاعتماد', en: 'License and ID reviewed by our team before approval' },
    { i: MessagesSquare, ar: 'محادثة مباشرة، وعلامة خضراء عند حضور الطرفين', en: 'Live chat, with a green mark when both are present' },
    { i: Star, ar: 'تقييم متبادل بعد انتهاء كل جلسة', en: 'Both sides rate each other after every session' },
  ];
  return (
    <div>
      <section className="dark relative overflow-hidden pb-14 pt-32 text-ink md:pb-20 md:pt-40">
        <img src="/img/bg-jeddah.jpg" alt="" className="kenburns absolute inset-0 size-full object-cover" />
        <div className="page-fade absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <p className="eyebrow-line text-2xl font-bold text-brand-text [&::after]:hidden">{t('الاستشارات العقارية', 'Real estate advice')}</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">{t('متردد في قرارك؟ اسأل مستشاراً مرخّصاً', 'Unsure about a decision? Ask a licensed advisor')}</h1>
            <ul className="mt-6 space-y-2.5">
              {feats.map(({ i: I, ar, en }) => <li key={en} className="flex items-center gap-2.5 font-medium"><I className="size-5 shrink-0 text-brand-text" />{t(ar, en)}</li>)}
            </ul>
            <div className="mt-8"><LinkButton size="lg" variant="outline" to={user ? '/app/consult/apply' : '/signup?role=advisor'}><UserPlus className="size-4" />{t('انضم كمستشار', 'Join as an advisor')}</LinkButton></div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 space-y-4">
          <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-center">
            <SearchBox value={q} onChange={(v) => update({ q: v || null })} placeholder={t('ابحث بالاسم أو منطقة النشاط', 'Search by name or area')} />
            <Select value={spec} onChange={(e) => update({ spec: e.target.value || null })} className="h-11 text-sm" aria-label={t('التخصص', 'Specialty')}>
              <option value="">{t('كل التخصصات', 'All specialties')}</option>
              {SPECIALTIES.map(([id, ar, en]) => <option key={id} value={id}>{t(ar, en)}</option>)}
            </Select>
            <Select value={years} onChange={(e) => update({ years: e.target.value || null })} className="h-11 text-sm" aria-label={t('سنوات الخبرة', 'Experience')}>
              <option value="">{t('أي خبرة', 'Any experience')}</option>
              {['5', '10', '15'].map((v) => <option key={v} value={v}>{t(`${v}+ سنوات`, `${v}+ years`)}</option>)}
            </Select>
            <Chip active={free} onClick={() => update({ free: free ? null : '1' })} className="h-11">{t('المتاحون', 'Available')}</Chip>
          </div>
          <ResultBar count={data ? items.length : null} sort={sort} onSort={(v) => update({ sort: v === 'default' ? null : v })} options={[
            { id: 'default', label: t('المقترح', 'Suggested'), why: t('الحسابات الحقيقية أولاً، ثم المتصلون والمتاحون، ثم التقييم والخبرة', 'Real accounts first, then online and available, then rating and experience') },
            { id: 'rating', label: t('الأعلى تقييماً', 'Top rated'), why: t('حسب متوسط تقييم العملاء ثم عدد التقييمات', 'By average client rating, then number of ratings') },
            { id: 'years', label: t('الأكثر خبرة', 'Most experienced'), why: t('حسب سنوات الخبرة التي أقرّ بها المستشار', 'By years of experience declared by the advisor') },
          ]} />
          <ActiveChips items={chips} onClearAll={() => clear(keys)} />
        </div>
        {loading && !data ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96 rounded-2xl" />)}</div>
        ) : error != null && !data ? (
          <p role="alert" className="rounded-2xl border border-line bg-surface p-8 text-center font-medium">{errText(error, lang)}</p>
        ) : items.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">{items.map((a, i) => <Reveal key={a.id} delay={Math.min(i, 5) * 0.05}><AdvisorCard a={a} onRequest={setPicked} /></Reveal>)}</div>
        ) : (
          <EmptyState icon={<MessagesSquare className="size-6" />} title={chips.length ? t('لا نتائج مطابقة', 'No matching results') : t('لا يوجد مستشارون معتمدون بعد', 'No approved advisors yet')} action={chips.length ? <Button onClick={() => clear(keys)}>{t('مسح الفلاتر', 'Clear filters')}</Button> : undefined} text={chips.length ? undefined : t('نراجع طلبات الانضمام حالياً. إذا كنت مستشاراً مرخّصاً فقدّم طلبك.', 'We are reviewing applications. If you are a licensed advisor, apply now.')} />
        )}
        <p className="mt-8 text-sm text-muted">{t('الآراء في الجلسات تخص المستشار وحده، ولا تُعد ضماناً من ضامن. سنوات الخبرة وعدد الصفقات يقرّ بها المستشار.', 'Advice in sessions is the advisor’s own and is not a guarantee from Dhamin. Experience and deal counts are declared by the advisor.')}</p>
      </section>
      <RequestModal advisor={picked} onClose={() => setPicked(null)} />
    </div>
  );
}
