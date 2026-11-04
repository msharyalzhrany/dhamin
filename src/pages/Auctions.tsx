// المزادات: قائمة المزادات الجارية والمنتهية، مع إنشاء مزاد للمستخدم المسجّل
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gavel, ShieldCheck, Timer, TrendingUp } from 'lucide-react';
import { AuctionCard, CreateAuctionModal, type Auction } from '@/components/auctions';
import { Reveal } from '@/components/Reveal';
import { Button } from '@/components/ui/button';
import { Chip, EmptyState, Skeleton } from '@/components/ui/misc';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';

export default function Auctions() {
  const { t, num } = usePrefs();
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading } = useApi<{ items: Auction[] }>('/auctions', { poll: 15000 });
  const [show, setShow] = useState<'live' | 'ended'>('live');
  const [create, setCreate] = useState(false);
  const items = data?.items ?? [];
  const liveCount = items.filter((a) => a.status === 'live').length;
  const shown = items.filter((a) => a.status === show);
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
            <p className="eyebrow-line text-lg font-semibold text-brand-text md:text-xl [&::after]:hidden">{t('مزادات ضامن', 'Dhamin Auctions')}</p>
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
          <Chip active={show === 'live'} onClick={() => setShow('live')}>{t('الجارية', 'Live')}</Chip>
          <Chip active={show === 'ended'} onClick={() => setShow('ended')}>{t('المنتهية', 'Ended')}</Chip>
        </div>
        {loading && !data ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[28rem] rounded-2xl" />)}</div>
        ) : shown.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{shown.map((a, i) => <Reveal key={a.id} delay={Math.min(i, 5) * 0.05}><AuctionCard a={a} /></Reveal>)}</div>
        ) : (
          <EmptyState icon={<Gavel className="size-6" />} title={show === 'live' ? t('لا توجد مزادات جارية الآن', 'No live auctions right now') : t('لا توجد مزادات منتهية', 'No ended auctions')} />
        )}
      </section>
      <CreateAuctionModal open={create} onClose={() => setCreate(false)} />
    </div>
  );
}
