// تفاصيل المزاد: السعر الحالي، العدّاد، المزايدة، وسجل المزايدات (يتحدّث تلقائياً)
import { useState, type FormEvent } from 'react';
import { ListingTitle } from '@/components/ListingTitle';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Bath, BedDouble, Crown, Expand, Gavel, MapPin } from 'lucide-react';
import { Countdown, type Auction } from '@/components/auctions';
import { PropertyImage } from '@/components/PropertyImage';
import { Button, LinkButton } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { api, errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/providers/auth';
import { nameOf, useMeta } from '@/providers/meta';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';

type Detail = Auction & { bids: { id: string; amount: number; at: string; bidder: string | null }[] };

export default function AuctionDetail() {
  const { id } = useParams();
  const { t, money, num, ago, lang } = usePrefs();
  const { user } = useAuth();
  const meta = useMeta();
  const nav = useNavigate();
  const toast = useToast();
  const { data: a, error, reload } = useApi<Detail>(`/auctions/${id}`, { poll: 5000 });
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  if (error && !a) return <div className="mx-auto max-w-xl px-4 pb-20 pt-32"><EmptyState icon={<Gavel className="size-6" />} title={errText(error, lang)} action={<LinkButton to="/auctions">{t('كل المزادات', 'All auctions')}</LinkButton>} /></div>;
  if (!a) return <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-20 pt-32 lg:grid-cols-[1fr_26rem]"><Skeleton className="aspect-[16/10] rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>;

  const live = a.status === 'live';
  const mineOwner = user?.id === a.ownerId;
  const leading = !!user && user.id === a.leaderId;
  const value = amount || String(a.minNextBid);
  const p = a.property;
  const facts = [
    p.bedrooms != null && { i: BedDouble, v: num(p.bedrooms), l: t('غرف', 'Beds') },
    p.bathrooms != null && { i: Bath, v: num(p.bathrooms), l: t('حمامات', 'Baths') },
    p.areaSqm != null && { i: Expand, v: `${num(p.areaSqm)} m²`, l: t('المساحة', 'Area') },
  ].filter(Boolean) as { i: typeof Bath; v: string; l: string }[];

  async function bid(e: FormEvent) {
    e.preventDefault();
    if (!user) return nav(`/login?next=${encodeURIComponent(`/auctions/${id}`)}`);
    setBusy(true);
    try {
      await api(`/auctions/${id}/bids`, { method: 'POST', body: { amount: Number(value) } });
      toast(t('سُجّلت مزايدتك', 'Your bid is in'));
      setAmount('');
      reload();
    } catch (err) { toast(errText(err, lang), 'err'); reload(); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6">
      <Link to="/auctions" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowRight className="size-4 ltr:rotate-180" />{t('كل المزادات', 'All auctions')}</Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-6">
          <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-surface-2"><PropertyImage src={p.cover} alt={p.title} /></div>
          <header>
            <h1 className="text-3xl font-semibold leading-snug md:text-4xl"><ListingTitle p={p} /></h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted"><MapPin className="size-4 text-brand-text" />{nameOf(meta.districts, p.district, lang)}</p>
          </header>
          {facts.length > 0 && (
            <dl className="grid grid-cols-3 gap-3">
              {facts.map(({ i: I, v, l }) => <div key={l} className="rounded-xl border border-line bg-surface p-4"><dt className="flex items-center gap-2 text-sm text-muted"><I className="size-4 text-brand-text" />{l}</dt><dd className="num mt-1 text-lg font-bold">{v}</dd></div>)}
            </dl>
          )}
          <LinkButton to={`/properties/${p.id}`} variant="outline">{t('تفاصيل العقار الكاملة', 'Full property details')}</LinkButton>
          <section>
            <h2 className="mb-3 text-xl font-semibold">{t('سجل المزايدات', 'Bid history')}</h2>
            {a.bids.length ? (
              <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {a.bids.map((b, i) => (
                  <li key={b.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="flex items-center gap-2 font-medium">{i === 0 && <Crown className="size-4 text-brand-text" />}{b.bidder}<span className="text-xs font-normal text-muted">{ago(b.at)}</span></span>
                    <span className="num font-bold">{money(b.amount)}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">{t('لا توجد مزايدات بعد. كن أول المزايدين.', 'No bids yet. Be the first.')}</p>}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-card">
            <div>
              <p className="text-sm text-muted">{live ? (a.bidsCount ? t('أعلى مزايدة', 'Highest bid') : t('سعر البداية', 'Starting price')) : t('السعر النهائي', 'Final price')}</p>
              <p className="num mt-1 text-4xl font-bold text-brand-text">{money(a.currentPrice)}</p>
              <p className="mt-1 text-sm text-muted"><span className="num font-semibold text-ink">{num(a.bidsCount)}</span> {t('مزايدة', 'bids')}{a.leaderName ? <> · {t('المتصدّر', 'Leader')}: <b className="text-ink">{a.leaderName}</b></> : null}</p>
            </div>
            <Countdown endsAt={a.endsAt} onEnd={reload} />
            {live ? (
              mineOwner ? <p className="rounded-xl bg-brand-soft p-4 text-sm font-medium text-brand-text">{t('هذا مزادك، تابع المزايدات هنا.', 'This is your auction. Follow the bids here.')}</p>
              : leading ? <p className="rounded-xl bg-brand-soft p-4 text-sm font-medium text-brand-text">{t('أنت صاحب أعلى مزايدة الآن.', 'You hold the highest bid.')}</p>
              : (
                <form onSubmit={bid} className="space-y-3">
                  <label className="block text-sm font-medium" htmlFor="bid-amount">{t('مبلغ مزايدتك (ريال)', 'Your bid (SAR)')}</label>
                  <Input id="bid-amount" type="number" dir="ltr" className="num text-lg font-bold" min={a.minNextBid} step={a.minIncrement} value={value} onChange={(e) => setAmount(e.target.value)} required />
                  <p className="text-xs text-muted">{t('أقل مزايدة', 'Minimum bid')}: <span className="num font-semibold text-ink">{money(a.minNextBid)}</span> · {t('الزيادة', 'Step')}: <span className="num font-semibold text-ink">{money(a.minIncrement)}</span></p>
                  <Button type="submit" size="lg" className="w-full" loading={busy}><Gavel className="size-4" />{user ? t('زايد الآن', 'Place bid') : t('سجّل الدخول لتزايد', 'Sign in to bid')}</Button>
                </form>
              )
            ) : (
              <p className="rounded-xl bg-surface-2 p-4 text-sm font-medium">{a.leaderName ? t(`انتهى المزاد. الفائز: ${a.leaderName}`, `Ended. Winner: ${a.leaderName}`) : t('انتهى المزاد بدون مزايدات.', 'Ended with no bids.')}</p>
            )}
            <p className="text-xs leading-relaxed text-muted">{t('لا يُخصم أي مبلغ عند المزايدة. صاحب أعلى مزايدة يتواصل مع المالك ويكمل بصفقة موثّقة داخل ضامن.', 'No money is charged when bidding. The highest bidder contacts the owner and completes a documented deal on Dhamin.')}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
