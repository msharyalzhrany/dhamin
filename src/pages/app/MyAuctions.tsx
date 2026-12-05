// لوحة المستخدم: مزاداتي والمزادات التي زايدت عليها
import { useState } from 'react';
import { ListingTitle } from '@/components/ListingTitle';
import { Link } from 'react-router-dom';
import { Gavel, Plus } from 'lucide-react';
import { CreateAuctionModal, type Auction } from '@/components/auctions';
import { PropertyImage } from '@/components/PropertyImage';
import { card } from '@/components/dashboard/widgets';
import { Button, LinkButton } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';
import { cn } from '@/lib/utils';

function Table({ items, me }: { items: Auction[]; me?: string }) {
  const { t, money, num, date } = usePrefs();
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => (
        <li key={a.id}>
          <Link to={`/auctions/${a.id}`} className="flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-surface-2">
            <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2"><PropertyImage src={a.property.cover} alt="" /></div>
            <div className="min-w-44 flex-1">
              <p className="truncate font-semibold"><ListingTitle p={a.property} /></p>
              <p className="text-sm text-muted">{a.status === 'live' ? t('ينتهي', 'Ends') : t('انتهى', 'Ended')} {date(a.endsAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', calendar: 'gregory' })}</p>
            </div>
            <div className="text-end"><p className="num font-bold">{money(a.currentPrice)}</p><p className="text-sm text-muted"><span className="num">{num(a.bidsCount)}</span> {t('مزايدة', 'bids')}</p></div>
            {a.status === 'live' ? <Badge tone="solid">{me && a.leaderId === me ? t('أنت المتصدّر', 'You lead') : t('جاري', 'Live')}</Badge> : <Badge tone="outline">{me && a.leaderId === me ? t('فزت بالمزاد', 'You won') : t('منتهي', 'Ended')}</Badge>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function MyAuctions() {
  const { t } = usePrefs();
  const { user } = useAuth();
  const { data, loading } = useApi<{ owned: Auction[]; bidding: Auction[] }>('/auctions/mine');
  const [create, setCreate] = useState(false);
  return (
    <div className="mx-auto max-w-[96rem] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-semibold">{t('المزادات', 'Auctions')}</h1><p className="mt-1 text-muted">{t('تابع مزاداتك ومزايداتك في مكان واحد.', 'Follow your auctions and bids in one place.')}</p></div>
        <div className="flex gap-2"><Button onClick={() => setCreate(true)}><Plus className="size-4" />{t('إنشاء مزاد', 'Create auction')}</Button><LinkButton to="/auctions" variant="outline">{t('تصفّح المزادات', 'Browse auctions')}</LinkButton></div>
      </header>
      {loading && !data ? <Skeleton className="h-72 rounded-2xl" /> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <section className={cn(card, 'overflow-hidden')}>
            <h2 className="border-b border-line p-4 text-lg font-semibold">{t('مزاداتي', 'My auctions')}</h2>
            {data?.owned.length ? <Table items={data.owned} /> : <div className="p-4"><EmptyState icon={<Gavel className="size-6" />} title={t('لم تنشئ مزاداً بعد', 'No auctions yet')} /></div>}
          </section>
          <section className={cn(card, 'overflow-hidden')}>
            <h2 className="border-b border-line p-4 text-lg font-semibold">{t('مزايداتي', 'My bids')}</h2>
            {data?.bidding.length ? <Table items={data.bidding} me={user?.id} /> : <div className="p-4"><EmptyState icon={<Gavel className="size-6" />} title={t('لم تزايد بعد', 'No bids yet')} /></div>}
          </section>
        </div>
      )}
      <CreateAuctionModal open={create} onClose={() => setCreate(false)} />
    </div>
  );
}
