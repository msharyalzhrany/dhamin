// الصفحة الرئيسية — دمج: هيرو saas-template + أقسام Absher (خدمات/أرقام) + NexDash (أقسام داكنة/فاتحة) + بطاقات card-14
import { useEffect, useRef, useState } from 'react';
import { ListingTitle } from '@/components/ListingTitle';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, BadgeCheck, Building2, Check, ChevronDown, FileSignature, Gavel, HandCoins, Handshake, KeyRound, Search, ShieldCheck, Star, TrendingUp } from 'lucide-react';
import { LinkButton, buttonStyles } from '@/components/ui/button';
import { Badge, Progress, SectionHead } from '@/components/ui/misc';
import { Select } from '@/components/ui/field';
import { Counter, Reveal } from '@/components/Reveal';
import { PropertyCard } from '@/components/PropertyCard';
import { AuctionCard, type Auction } from '@/components/auctions';
import { JeddahLandmarks } from '@/components/JeddahLandmarks';
import { VideoPortal } from '@/components/VideoPortal';
import { ScrollTimeline } from '@/components/ScrollTimeline';
import { Seal } from '@/components/RealEstateArt';
import { LogoMark } from '@/components/Logo';
import { PROMOS } from '@/lib/promos';
import { usePrefs } from '@/providers/prefs';
import { useMeta } from '@/providers/meta';
import { useApi } from '@/lib/useApi';
import { useAutoCycle } from '@/lib/useAuto';
import { cn } from '@/lib/utils';
import type { Property } from '@/lib/types';

/* ---------- 1) الهيرو ---------- */
function SearchPanel() {
  const { t, L } = usePrefs();
  const meta = useMeta();
  const nav = useNavigate();
  const [type, setType] = useState<'sale' | 'rent' | 'invest'>('sale');
  const [district, setDistrict] = useState('');
  const [pt, setPt] = useState('');
  const tabs = [['sale', t('شراء', 'Buy')], ['rent', t('إيجار', 'Rent')], ['invest', t('استثمار', 'Invest')]] as const;
  function go() {
    if (type === 'invest' && !district && !pt) return nav('/invest');
    const q = new URLSearchParams({ listingType: type });
    if (district) q.set('district', district);
    if (pt) q.set('propertyType', pt);
    nav(`/properties?${q}`);
  }
  return (
    <div className="w-full border-y border-ink/80 text-start text-ink">
      <div className="grid items-stretch lg:grid-cols-[auto_1fr_1fr_auto]">
        <div className="flex border-b border-line lg:border-b-0 lg:border-e">
          {tabs.map(([id, label]) => (
            <button key={id} onClick={() => setType(id)} aria-pressed={type === id} className={cn('relative min-w-0 flex-1 px-1 py-5 text-sm font-semibold transition-colors sm:px-6', type === id ? 'text-brand-text' : 'text-muted hover:text-ink')}>
              {type === id && <motion.span layoutId="hero-tab" className="absolute inset-x-4 bottom-0 h-0.5 bg-brand" transition={{ type: 'spring', damping: 28, stiffness: 340 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <div className="border-b border-line p-2 lg:border-b-0 lg:border-e"><Select aria-label={t('الحي', 'District')} value={district} onChange={(e) => setDistrict(e.target.value)} className="border-0 bg-transparent"><option value="">{t('كل أحياء جدة', 'All Jeddah districts')}</option>{meta.districts.map((d) => <option key={d.id} value={d.id}>{L(d)}</option>)}</Select></div>
        <div className="border-b border-line p-2 lg:border-b-0 lg:border-e"><Select aria-label={t('نوع العقار', 'Property type')} value={pt} onChange={(e) => setPt(e.target.value)} className="border-0 bg-transparent"><option value="">{t('كل الأنواع', 'All types')}</option>{meta.propertyTypes.map((d) => <option key={d.id} value={d.id}>{L(d)}</option>)}</Select></div>
        <button onClick={go} className="flex items-center justify-center gap-2 bg-ink px-10 py-5 font-semibold text-bg transition-colors hover:bg-brand hover:text-on-brand"><Search className="size-4" />{t('ابحث', 'Search')}</button>
      </div>
    </div>
  );
}

function Start() {
  const { t } = usePrefs();
  return (
    <section id="start" className="pt-24">
      <PromoTicker variant={TICKER_VARIANT} />
      <div className="mx-auto max-w-7xl px-5 pb-6 pt-14 sm:px-8">
        <h2 className="mb-6 text-2xl font-semibold md:text-3xl">{t('ابحث عن عقارك', 'Find your property')}</h2>
        <SearchPanel />
      </div>
    </section>
  );
}

/* ---------- شبكة العقارات ---------- */
function ListingGrid({ eyebrow, title, query, to, soft }: { eyebrow: string; title: string; query: string; to: string; soft?: boolean }) {
  const { t } = usePrefs();
  const { data } = useApi<{ items: Property[] }>(`/properties?${query}&pageSize=6`);
  if (data && !data.items.length) return null;
  return (
    <section className={cn('px-5 py-16 sm:px-8 md:py-20', soft ? 'bg-hero' : 'bg-bg')}>
      <div className="mx-auto max-w-7xl">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow={eyebrow} title={title} />
          <LinkButton to={to} variant="outline">{t('عرض الكل', 'View all')}<ArrowRight className="size-4 rtl:rotate-180" /></LinkButton>
        </Reveal>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data ? data.items.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.06}><PropertyCard p={p} /></Reveal>) : Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-[26rem] rounded-2xl" />)}
        </div>
      </div>
    </section>
  );
}

/* ---------- مزادات جارية ---------- */
function LiveAuctions() {
  const { t } = usePrefs();
  const { data } = useApi<{ items: Auction[] }>('/auctions');
  const live = (data?.items ?? []).filter((a) => a.status === 'live').slice(0, 3);
  if (!live.length) return null;
  return (
    <section className="bg-bg px-5 py-16 sm:px-8 md:py-20">
      <div className="mx-auto max-w-7xl">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow={t('مزادات مباشرة', 'Live auctions')} title={t('زايد قبل انتهاء الوقت', 'Bid before time runs out')} />
          <LinkButton to="/auctions" variant="outline">{t('كل المزادات', 'All auctions')}<ArrowRight className="size-4 rtl:rotate-180" /></LinkButton>
        </Reveal>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{live.map((a, i) => <Reveal key={a.id} delay={i * 0.06}><AuctionCard a={a} /></Reveal>)}</div>
      </div>
    </section>
  );
}

/* ---------- تعريف + مجسّم 3D ---------- */
function Intro() {
  const { t } = usePrefs();
  const points = [
    [ShieldCheck, t('عقد مختوم', 'Sealed contract'), t('بصمة رقمية تمنع التلاعب بعد التوقيع.', 'A digital fingerprint prevents tampering after signing.')],
    [FileSignature, t('توقيع إلكتروني', 'E-signature'), t('يوقّع كل طرف باسمه المسجّل في حسابه.', 'Each party signs with their account name.')],
    [BadgeCheck, t('تأكيد من الطرفين', 'Confirmed by both'), t('التحويل والاستلام يوثّقهما الطرفان في كل صفقة.', 'Both sides record transfer and receipt on every deal.')],
  ] as const;
  return (
    <section className="relative overflow-hidden bg-hero px-5 py-20 md:py-28">
      
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
        <Reveal>
          <p className="mb-5 eyebrow-line text-2xl font-bold text-brand-text [&::after]:hidden">{t('عن ضامن', 'About Dhamin')}</p>
          <h2 className="text-3xl font-semibold leading-tight md:text-5xl">{t('وساطة عقارية مبنية على الشفافية والنزاهة', 'Real-estate brokerage built on transparency and integrity')}</h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t('ضامن منصة في جدة تجمع البائع والمشتري والمؤجّر والمستأجر في مكان واحد، بصفقة واضحة الخطوات من أول رسالة حتى المفتاح.', 'Dhamin is a Jeddah platform bringing buyers, sellers, landlords and tenants together, with a clear deal path from first message to the key.')}</p>
          <ul className="mt-8 border-t border-line">
            {points.map(([I, h, p]) => (
              <li key={h} className="group flex items-center gap-4 border-b border-line py-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-line text-brand-text transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand"><I className="size-5" /></span>
                <div><h3 className="font-semibold">{h}</h3><p className="text-sm text-muted">{p}</p></div>
              </li>
            ))}
          </ul>
          <LinkButton to="/signup" size="lg" className="mt-8">{t('ابدأ الآن', 'Get started')}<ArrowRight className="size-4 rtl:rotate-180" /></LinkButton>
        </Reveal>
        <JeddahLandmarks />
      </div>
    </section>
  );
}

/* ---------- 2) الخدمات الفورية (على طريقة أبشر) ---------- */
const CYCLE_MS = 5000;
function Services() {
  const { t } = usePrefs();
  const tabs = [
    { k: t('أشتري', 'I want to buy'), items: [[Building2, t('فلل وشقق للبيع', 'Villas & apartments'), '/properties?listingType=sale', '/img/hero-poster.jpg'], [Search, t('بحث بالحي والميزانية', 'Search by district & budget'), '/properties', '/img/riyadh-aerial.jpg'], [FileSignature, t('عقد بيع موثّق', 'Sealed sale contract'), '/#how', '/img/jeddah-corniche.jpg']] },
    { k: t('أستأجر', 'I want to rent'), items: [[KeyRound, t('شقق ومحلات للإيجار', 'Rentals'), '/properties?listingType=rent', '/img/bg-jeddah.jpg'], [FileSignature, t('عقد إيجار بتوقيع إلكتروني', 'E-signed lease'), '/#how', '/img/yanbu-tower.jpg'], [BadgeCheck, t('ملاك موثّقون بتقييم', 'Rated, verified owners'), '/#trust', '/img/bg-sea.jpg']] },
    { k: t('أستثمر', 'I want to invest'), items: [[TrendingUp, t('فرص بعائد متوقع', 'Opportunities with expected return'), '/invest', '/img/bg-skyline.jpg'], [HandCoins, t('محاكي العائد', 'Return simulator'), '/invest#simulator', '/img/riyadh-aerial.jpg'], [Gavel, t('المزادات', 'Auctions'), '/auctions', '/img/riyadh-night.jpg']] },
    { k: t('أعرض عقاري', 'I want to list'), items: [[Building2, t('أضف عقارك بالصور', 'Add your property with photos'), '/app/properties/new', '/img/hero-poster.jpg'], [Handshake, t('تواصل وصفقة داخل المنصة', 'Chat & deal in one place'), '/app/messages', '/img/bg-sea.jpg'], [Star, t('تقييمات بعد الصفقة', 'Reviews after the deal'), '/#trust', '/img/jeddah-corniche.jpg']] },
  ];
  // تتبدّل التبويبات تلقائياً، وتتوقف عند المرور، وتقف نهائياً إذا اختار المستخدم تبويباً
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-80px' });
  const reduce = useReducedMotion();
  const [hold, setHold] = useState(false);
  const [picked, setPicked] = useState(false);
  const running = inView && !hold && !picked && !reduce;
  const [tab, setTab] = useAutoCycle(tabs.length, CYCLE_MS, running);
  const [hover, setHover] = useState(0);
  useEffect(() => setHover(0), [tab]);
  return (
    <section className="bg-hero px-5 py-20 sm:px-8 md:py-28">
      <div ref={ref} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)} className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <Reveal><SectionHead eyebrow={t('خدمات فورية', 'Instant services')} title={t('ماذا تريد أن تفعل اليوم؟', 'What do you want to do today?')} /></Reveal>
          <div className="mt-10 flex flex-col">
            {tabs.map((x, i) => (
              <button key={i} onClick={() => { setTab(i); setPicked(true); }} aria-pressed={tab === i} className={cn('relative border-t border-line py-4 text-start font-display text-xl font-semibold transition-colors md:text-2xl', tab === i ? 'text-brand-text' : 'text-ink/70 hover:text-ink')}>
                {x.k}
                {tab === i && running && <motion.span aria-hidden key={tab} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: CYCLE_MS / 1000, ease: 'linear' }} className="absolute inset-x-0 -top-px h-0.5 origin-left bg-brand rtl:origin-right" />}
              </button>
            ))}
          </div>
        </div>
        <div className="grid overflow-hidden rounded-2xl border border-line bg-surface shadow-card lg:grid-cols-[1.15fr_1fr]">
          <div className="relative order-first aspect-[16/10] overflow-hidden bg-surface-2 lg:order-last lg:aspect-auto">
            <AnimatePresence initial={false}>
              <motion.img key={tabs[tab].items[Math.min(hover, 2)][3] as string} src={tabs[tab].items[Math.min(hover, 2)][3] as string} alt="" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0 size-full object-cover" />
            </AnimatePresence>
          </div>
          <div className="divide-y divide-line">
            {tabs[tab].items.map(([I, label, to]: any, i: number) => (
              <Link key={label} to={to} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} className={cn('group flex min-h-28 items-center gap-5 p-6 transition-colors', hover === i ? 'bg-brand-soft text-brand-text' : 'hover:bg-surface-2')}>
                <span className="num text-sm text-muted">0{i + 1}</span>
                <span className="flex-1 text-xl font-medium md:text-2xl">{label}</span>
                <I className="size-6 text-brand-text" />
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 5) كيف تعمل ---------- */
function How() {
  const { t } = usePrefs();
  const steps = [
    [Handshake, t('اتفاق', 'Agree'), t('تواصل مع الطرف الآخر داخل المنصة واتفقا على السعر والمدة.', 'Chat in-platform and agree on price and term.')],
    [FileSignature, t('عقد وتوقيع', 'Contract & sign'), t('يُنشأ العقد تلقائياً من بيانات الطرفين والعقار، ويوقّعه الطرفان إلكترونياً.', 'The contract is generated from both parties and the property, then e-signed.')],
    [HandCoins, t('تم التحويل', 'Transferred'), t('الدافع يؤكد أنه حوّل المبلغ.', 'The payer confirms the transfer.')],
    [BadgeCheck, t('تم الاستلام', 'Received'), t('المستلم يؤكد الاستلام فتكتمل الصفقة.', 'The receiver confirms and the deal completes.')],
    [Star, t('تقييم', 'Review'), t('يقيّم كل طرف الآخر لبناء الثقة.', 'Each side reviews the other to build trust.')],
  ] as const;
  return (
    <section id="how" className="relative scroll-mt-20 overflow-hidden bg-bg px-5 py-20 md:py-28">
      <div className="relative mx-auto max-w-5xl">
        <Reveal><SectionHead align="center" eyebrow={t('كيف تعمل', 'How it works')} title={t('خمس خطوات واضحة.', 'Five clear steps.')} text={t('كل خطوة تظهر للطرفين، ولا تنتقل الصفقة إلا بتأكيد صريح.', 'Every step is visible to both sides and the deal only advances on explicit confirmation.')} /></Reveal>
        <div className="mt-14"><ScrollTimeline steps={steps.map(([icon, title, text]) => ({ icon, title, text }))} /></div>
      </div>
    </section>
  );
}

/* ---------- 6) أرقام (على طريقة أبشر) ---------- */
function Stats() {
  const { t } = usePrefs();
  const { data } = useApi<{ activeListings: number; completedDeals: number; members: number; districts: number }>('/stats');
  const items = [[data?.activeListings ?? 0, t('عقار نشط', 'Active listings')], [data?.districts ?? 0, t('حي في جدة', 'Jeddah districts')], [data?.members ?? 0, t('عضو', 'Members')], [data?.completedDeals ?? 0, t('صفقة مكتملة', 'Completed deals')]] as const;
  return (
    <section className="bg-deep px-5 sm:px-8">
      <div className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
        {items.map(([n, l]) => (
          <div key={l} className="border-white/15 px-2 py-12 text-center text-white lg:border-s lg:first:border-s-0"><Counter to={n} className="num text-5xl font-bold text-accent md:text-6xl" /><p className="mt-2 font-medium">{l}</p></div>
        ))}
      </div>
    </section>
  );
}

/* ---------- 7) الثقة ---------- */
function Trust() {
  const { t } = usePrefs();
  const f = [
    [ShieldCheck, t('عقد مختوم', 'Sealed contract'), t('بصمة رقمية تمنع التلاعب بعد التوقيع.', 'A digital fingerprint prevents tampering after signing.')],
    [FileSignature, t('توقيع إلكتروني', 'E-signature'), t('يوقّع كل طرف باسمه المسجّل في حسابه.', 'Each party signs with their account name.')],
    [BadgeCheck, t('حسابات موثّقة', 'Verified accounts'), t('جوال وعنوان وطني مختصر لكل مستخدم.', 'Phone and short national address for every user.')],
    [Star, t('تقييمات حقيقية', 'Real reviews'), t('لا يقيّم إلا من أتمّ صفقة فعلية.', 'Only those who completed a deal can review.')],
  ] as const;
  return (
    <section id="trust" className="scroll-mt-16 bg-bg px-5 py-24 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
        <Reveal className="space-y-8"><SectionHead eyebrow={t('لماذا ضامن', 'Why Dhamin')} title={t('ثقة مبنية على تفاصيل، لا وعود.', 'Trust built on details, not promises.')} text={t('كل ما تحتاجه لإتمام صفقة بين فردين، في مكان واحد.', 'Everything to close a deal between two individuals, in one place.')} /><Seal text={t('ضامن · عقد مختوم · توقيع إلكتروني · تأكيد الطرفين · ', 'DHAMIN · SEALED CONTRACT · E-SIGNATURE · BOTH SIDES · ')} /></Reveal>
        <div className="grid border-s border-t border-line sm:grid-cols-2">
          {f.map(([I, h, p], i) => <Reveal key={h} delay={i * 0.08} className="group border-b border-e border-line p-8 transition-colors hover:bg-ink hover:text-bg"><I className="mb-10 size-7 text-brand-text group-hover:text-accent" /><h3 className="text-xl font-semibold">{h}</h3><p className="mt-2 text-sm opacity-85">{p}</p></Reveal>)}
        </div>
      </div>
    </section>
  );
}

/* ---------- 8) فرص استثمارية ---------- */
function InvestTeaser() {
  const { t, money, num } = usePrefs();
  const { data } = useApi<{ items: Property[] }>('/properties?listingType=invest&pageSize=3');
  return (
    <section className="bg-bg px-5 py-24">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Reveal><SectionHead eyebrow={t('استثمار', 'Investing')} title={t('ابدأ بمبلغ صغير وتابع عائدك.', 'Start small and track your return.')} text={t('محاكاة استثمارية — لا تُباع أسهم حقيقية.', 'Simulation only — no real shares are sold.')} /></Reveal>
          <LinkButton to="/invest" variant="dark">{t('كل الفرص', 'All opportunities')}</LinkButton>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {(data?.items ?? []).map((p, i) => p.investment && (
            <Reveal key={p.id} delay={i * 0.08}>
              <Link to={`/properties/${p.id}`} className="lift block rounded-2xl border border-line bg-surface p-6 shadow-card">
                <Badge>{t('فرصة استثمارية', 'Investment')}</Badge>
                <h3 className="mt-3 line-clamp-2 min-h-[3.2rem] text-lg font-bold"><ListingTitle p={p} /></h3>
                <div className="mt-4 flex items-baseline justify-between"><span className="text-xs text-muted">{t('المبلغ المحصّل', 'Amount raised')}</span><span className="num font-bold">{money(p.investment.raisedAmount)}</span></div>
                <Progress value={p.investment.progressPct} className="mt-2" />
                <p className="mt-1.5 flex justify-between text-xs text-muted"><span>{t('نسبة التغطية', 'Coverage')} <span className="num font-bold text-ink">{num(p.investment.progressPct)}%</span></span><span>{t('المستهدف', 'Target')} <span className="num">{money(p.investment.targetAmount)}</span></span></p>
                <div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-muted">{t('عائد متوقع', 'Return')}</p><p className="num font-bold text-brand-text">{num(p.investment.expectedReturnPct)}%</p></div><div><p className="text-xs text-muted">{t('المدة', 'Term')}</p><p className="num font-bold">{num(p.investment.durationMonths)} {t('شهر', 'mo')}</p></div></div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 9) أسئلة شائعة ---------- */
function Faq() {
  const { t } = usePrefs();
  const [open, setOpen] = useState<number | null>(0);
  const q = [
    [t('هل أحتاج حساباً للتصفح؟', 'Do I need an account to browse?'), t('لا. التصفح مفتوح للجميع، وأي إجراء (رسالة، مفضلة، صفقة) يحوّلك للدخول ثم يعيدك لنفس المكان.', 'No. Browsing is open. Any action (message, favorite, deal) takes you to sign in and brings you back.')],
    [t('كم عقاراً وصفقة أستطيع؟', 'How many listings and deals can I have?'), t('حتى 5 إعلانات نشطة و3 صفقات نشطة لكل فرد.', 'Up to 5 active listings and 3 active deals per individual.')],
    [t('هل تنتقل الأموال عبر ضامن؟', 'Does money move through Dhamin?'), t('لا. التحويل يتم بينكما، وضامن يوثّق تأكيد الطرفين (تم التحويل / تم الاستلام).', 'No. You transfer directly; Dhamin records both confirmations (transferred / received).')],
    [t('ماذا لو حدثت مشكلة بعد التحويل؟', 'What if something goes wrong after the transfer?'), t('تفتح تذكرة دعم وتتابع حالتها من حسابك.', 'Open a support ticket and track its status from your account.')],
    [t('هل الاستثمار حقيقي؟', 'Is investing real?'), t('حالياً محاكاة لعرض الفكرة، بدون بيع أسهم حقيقية.', 'Currently a simulation to demonstrate the idea — no real shares.')],
  ];
  return (
    <section id="faq" className="scroll-mt-16 bg-hero px-5 py-24 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_1.5fr]">
        <Reveal><SectionHead eyebrow={t('أسئلة شائعة', 'FAQ')} title={t('إجابات سريعة.', 'Quick answers.')} /></Reveal>
        <div className="border-b border-ink/80">
          {q.map(([h, p], i) => (
            <div key={i} className="overflow-hidden border-t border-ink/80">
              <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-6 text-start font-display text-lg font-medium">{h}<ChevronDown className={cn('size-5 shrink-0 transition-transform', open === i && 'rotate-180')} /></button>
              <AnimatePresence initial={false}>{open === i && <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden"><p className="max-w-2xl pb-6 leading-relaxed text-muted">{p}</p></motion.div>}</AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Tour() {
  const { t, lang } = usePrefs();
  const [vl, setVl] = useState(lang);
  useEffect(() => setVl(lang), [lang]); // تغيير لغة الموقع يغيّر لغة الفيديو، ويمكن تبديلها هنا وحدها
  return (
    <section id="tour" className="scroll-mt-16 px-5 py-24 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Reveal><SectionHead align="center" eyebrow={t('شاهد ضامن', 'Watch Dhamin')} title={t('تعرّف على ضامن في دقيقة.', 'Meet Dhamin in a minute.')} /></Reveal>
        <div className="mt-6 flex justify-center gap-2" role="group" aria-label={t('لغة الفيديو', 'Video language')}>
          {(['ar', 'en'] as const).map((l) => (
            <button key={l} onClick={() => setVl(l)} aria-pressed={vl === l} className={cn('rounded-full border px-5 py-2 text-sm font-semibold transition', vl === l ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-muted hover:text-ink')}>{l === 'ar' ? 'العربية' : 'English'}</button>
          ))}
        </div>
        <video key={vl} controls playsInline preload="metadata" className="mx-auto mt-6 aspect-video w-full rounded-2xl bg-black shadow-card" aria-label={t('فيديو تعريفي بضامن', 'Dhamin introduction video')}>
          <source src={`/video/tour-${vl}.mp4`} type="video/mp4" />
        </video>
      </div>
    </section>
  );
}

function Cta() {
  const { t } = usePrefs();
  return (
    <section className="relative overflow-hidden bg-deep px-5 pb-[calc(12.75vw+3rem)] pt-24 text-white md:pt-32">
      <img src="/img/bg-skyline.jpg" alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
      <Reveal className="relative mx-auto max-w-7xl sm:px-3">
        <h2 className="max-w-3xl text-4xl font-semibold leading-tight [text-shadow:0_2px_20px_rgb(0_0_0/.45)] md:text-6xl">{t('جاهز لصفقتك الأولى؟', 'Ready for your first deal?')}</h2>
        <p className="mt-4 max-w-md text-lg font-medium [text-shadow:0_1px_10px_rgb(0_0_0/.5)]">{t('أنشئ حسابك في دقيقة وابدأ.', 'Create your account in a minute and begin.')}</p>
        <div className="mt-8 flex flex-wrap gap-3"><LinkButton to="/signup" size="lg" variant="accent">{t('إنشاء حساب', 'Create account')}</LinkButton><LinkButton to="/properties" variant="glass" size="lg">{t('تصفّح العقارات', 'Browse properties')}</LinkButton></div>
      </Reveal>
    </section>
  );
}

/* ---------- شريط إعلاني متحرك (مثل شريط الأخبار) — 4 تصاميم، الرقم يتحدد في TICKER_VARIANT ---------- */
const TICKER_VARIANT: 1 | 2 | 3 | 4 = 3;

function PromoTicker({ variant = TICKER_VARIANT }: { variant?: number }) {
  const { lang, t } = usePrefs();
  const items = [...PROMOS, ...PROMOS]; // مكرّر مرتين للحركة المتصلة
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const name = (p: (typeof PROMOS)[number]) => (lang === 'ar' ? p.kind.ar : p.kind.en);
  const offer = (p: (typeof PROMOS)[number]) => (lang === 'ar' ? p.offer.ar : p.offer.en);
  const tag = (p: (typeof PROMOS)[number]) => (lang === 'ar' ? p.tag.ar : p.tag.en);
  const track = (render: (p: (typeof PROMOS)[number], i: number) => React.ReactNode, cls = '') => (
    <div className={cn('ticker-track flex w-max items-center', cls)} data-dir={lang === 'ar' ? 'right' : 'left'}>{items.map(render)}</div>
  );
  const fade = (from: string) => (<>
    <div className={cn('pointer-events-none absolute inset-y-0 left-0 z-10 w-14 bg-gradient-to-r to-transparent', from)} />
    <div className={cn('pointer-events-none absolute inset-y-0 right-0 z-10 w-14 bg-gradient-to-l to-transparent', from)} />
  </>);
  const label = t('عروض توضيحية', 'Sample offers');

  // 1) شريط أخضر ممتلئ بعرض الصفحة
  if (variant === 1) return (
    <div className="ticker relative overflow-hidden bg-brand text-deep" dir="ltr" role="region" aria-label={label}>
      {fade('from-brand')}
      {track((p, i) => (
        <Link key={i} to={p.to} dir={dir} className="flex shrink-0 items-center gap-2 px-6 py-2 text-xs hover:underline">
          <b className="font-bold">{name(p)}</b><span className="opacity-80">{offer(p)}</span>
          <span className="rounded-sm bg-deep px-2 py-0.5 text-xs font-bold text-brand">{tag(p)}</span><span className="ms-3 opacity-40" aria-hidden>●</span>
        </Link>
      ))}
    </div>
  );

  // 2) كبسولة زجاجية بنفس عرض القائمة العلوية
  if (variant === 2) return (
    <div className="mx-auto max-w-7xl px-3 sm:px-4">
      <div className="ticker relative overflow-hidden rounded-sm border border-white/20 bg-white/10 text-white backdrop-blur-md" dir="ltr" role="region" aria-label={label}>
        {fade('from-[#1b4538]/80')}
        {track((p, i) => (
          <Link key={i} to={p.to} dir={dir} className="flex shrink-0 items-center gap-2.5 px-5 py-2 text-xs hover:text-brand">
            <span className="size-1.5 rounded-sm bg-brand" /><b className="font-semibold">{name(p)}</b><span className="text-white/65">{offer(p)}</span>
            <span className="rounded-sm border border-brand/60 px-2 py-0.5 text-xs font-semibold text-brand">{tag(p)}</span>
          </Link>
        ))}
      </div>
    </div>
  );

  // 3) شريط "عاجل" بإخراج قنوات الأخبار: علامة ثابتة + نص يتحرك
  if (variant === 3) return (
    <div className="mx-auto max-w-7xl px-3 sm:px-4">
      <div className="flex overflow-hidden rounded-sm border border-white/15 bg-deep text-white" dir="ltr" role="region" aria-label={label}>
        <div dir={dir} className="z-20 flex shrink-0 items-center gap-2 bg-accent-fill px-4 text-xs font-extrabold text-white">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-sm bg-white/60" /><span className="relative size-2 rounded-sm bg-white" /></span>{label}
        </div>
        <div className="ticker relative min-w-0 flex-1 overflow-hidden">
          {fade('from-deep')}
          {track((p, i) => (
            <Link key={i} to={p.to} dir={dir} className="flex shrink-0 items-center gap-2 px-5 py-2 text-xs hover:text-accent">
              <b className="text-accent">{name(p)}</b><span className="text-white/75">{offer(p)}</span><b>{tag(p)}</b><span className="ms-3 text-white/25" aria-hidden>|</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );

  // 4) بطاقات بيضاء صغيرة متحركة
  return (
    <div className="ticker relative overflow-hidden py-1" dir="ltr" role="region" aria-label={label}>
      {track((p, i) => (
        <Link key={i} to={p.to} dir={dir} className="mx-1.5 flex shrink-0 items-center gap-2.5 rounded-sm bg-white py-1.5 ps-1.5 pe-4 text-xs text-deep shadow-md transition hover:-translate-y-0.5">
          <span className="rounded-sm bg-brand px-2.5 py-1 text-xs font-extrabold">{tag(p)}</span><b>{name(p)}</b><span className="text-deep/60">{offer(p)}</span>
        </Link>
      ))}
    </div>
  );
}

export default function Home() {
  const { t } = usePrefs();
  return (<><VideoPortal /><div className="relative z-10 -mt-[100svh] rounded-t-3xl bg-bg shadow-[0_-24px_50px_-20px_rgb(0_0_0/.35)]"><Start /><ListingGrid eyebrow={t('للتملّك', 'To own')} title={t('عقارات للبيع', 'Properties for Sale')} query="listingType=sale" to="/properties?listingType=sale" /><ListingGrid soft eyebrow={t('للسكن', 'To live in')} title={t('عقارات للإيجار', 'Properties for Rent')} query="listingType=rent" to="/properties?listingType=rent" /><LiveAuctions /><Intro /><How /><Stats /><Trust /><Services /><InvestTeaser /><Faq /><Tour /><Cta /></div></>);
}
