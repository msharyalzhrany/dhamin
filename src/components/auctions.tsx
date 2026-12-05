// عناصر المزادات: عدّاد الوقت، بطاقة المزاد، ونافذة إنشاء مزاد
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ListingTitle } from '@/components/ListingTitle';
import { Link, useNavigate } from 'react-router-dom';
import { Gavel, MapPin, Users } from 'lucide-react';
import { PropertyImage } from '@/components/PropertyImage';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/misc';
import { api, errText, serverNow } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/utils';
import { nameOf, useMeta } from '@/providers/meta';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import type { Property } from '@/lib/types';

export type Auction = {
  id: string; ownerId: string; startPrice: number; minIncrement: number; currentPrice: number; minNextBid: number;
  bidsCount: number; leaderId: string | null; leaderName: string | null; status: 'live' | 'ended'; endsAt: string; createdAt: string;
  property: { id: string; title: string; district: string; propertyType: string; price: number; areaSqm: number | null; bedrooms: number | null; bathrooms: number | null; cover: string | null };
};

export function Countdown({ endsAt, compact, onEnd }: { endsAt: string; compact?: boolean; onEnd?: () => void }) {
  const { t, num } = usePrefs();
  const [now, setNow] = useState(serverNow);
  useEffect(() => { const id = setInterval(() => setNow(serverNow()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, new Date(endsAt).getTime() - now);
  const running = useRef(left > 0);
  // لحظة وصول العدّاد للصفر نحدّث الصفحة، بدل بقاء «المزاد الآن» حتى التحديث الدوري
  useEffect(() => { if (!left && running.current) { running.current = false; onEnd?.(); } else if (left) running.current = true; }, [left, onEnd]);
  if (!left) return <p className="font-semibold text-muted">{t('انتهى المزاد', 'Auction ended')}</p>;
  const s = Math.floor(left / 1000);
  const parts: [number, string][] = [[Math.floor(s / 86400), t('يوم', 'days')], [Math.floor((s % 86400) / 3600), t('ساعة', 'hrs')], [Math.floor((s % 3600) / 60), t('دقيقة', 'min')], [s % 60, t('ثانية', 'sec')]];
  return (
    <div className="grid grid-cols-4 gap-1.5" role="timer" aria-label={t('الوقت المتبقي', 'Time left')}>
      {parts.map(([v, l]) => (
        <div key={l} className={cn('rounded-lg bg-surface-2 text-center', compact ? 'py-1.5' : 'py-3')}>
          <p className={cn('num font-bold text-ink', compact ? 'text-base' : 'text-2xl')}>{num(v).padStart(2, num(0))}</p>
          <p className="text-xs text-muted">{l}</p>
        </div>
      ))}
    </div>
  );
}

export function AuctionCard({ a, onEnd }: { a: Auction; onEnd?: () => void }) {
  const { t, money, num, lang } = usePrefs();
  const meta = useMeta();
  const live = a.status === 'live';
  return (
    <article className="lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
        <PropertyImage src={a.property.cover} alt={a.property.title} className="transition duration-700 group-hover:scale-105" />
        <span className={cn('absolute start-3 top-3 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold', live ? 'bg-accent-fill text-white' : 'bg-deep text-white')}>
          {live && <span className="size-2 animate-pulse rounded-full bg-white" />}{live ? t('المزاد الآن', 'Live now') : t('مزاد منتهي', 'Ended')}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="line-clamp-1 text-lg font-semibold"><Link to={`/auctions/${a.id}`} className="after:absolute after:inset-0"><ListingTitle p={a.property} /></Link></h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 text-brand-text" />{nameOf(meta.districts, a.property.district, lang)}</p>
        </div>
        <Countdown endsAt={a.endsAt} compact onEnd={onEnd} />
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <div>
            <p className="text-xs text-muted">{live ? (a.bidsCount ? t('أعلى مزايدة', 'Highest bid') : t('سعر البداية', 'Starting price')) : t('السعر النهائي', 'Final price')}</p>
            <p className="num text-xl font-bold text-brand-text">{money(a.currentPrice)}</p>
          </div>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Users className="size-4" /><span className="num font-semibold text-ink">{num(a.bidsCount)}</span> {t('مزايدة', 'bids')}</p>
        </div>
      </div>
    </article>
  );
}

export function CreateAuctionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const nav = useNavigate();
  const { data } = useApi<{ items: Property[] }>(open ? '/properties/mine' : null);
  const eligible = (data?.items ?? []).filter((p) => p.listingType === 'sale' && p.status === 'active');
  const [propertyId, setPropertyId] = useState('');
  const [startPrice, setStartPrice] = useState('');
  const [minIncrement, setMinIncrement] = useState('5000');
  const [days, setDays] = useState('7');
  const [busy, setBusy] = useState(false);
  const chosen = propertyId || eligible[0]?.id || '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ id: string }>('/auctions', { method: 'POST', body: { propertyId: chosen, startPrice: Number(startPrice), minIncrement: Number(minIncrement), days: Number(days) } });
      toast(t('بدأ مزادك', 'Your auction is live'));
      onClose();
      nav(`/auctions/${r.id}`);
    } catch (err) { toast(errText(err, lang), 'err'); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('إنشاء مزاد', 'Create an auction')}>
      {data && !eligible.length ? (
        <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">{t('تحتاج عقار بيع نشطاً في حسابك لإنشاء مزاد.', 'You need an active sale listing to create an auction.')} <Link to="/app/properties/new" className="font-semibold text-brand-text underline">{t('أضف عقاراً', 'Add a property')}</Link></p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('العقار', 'Property')}>{(id) => <Select id={id} value={chosen} onChange={(e) => setPropertyId(e.target.value)} required>{eligible.map((p) => <option key={p.id} value={p.id}><ListingTitle p={p} /></option>)}</Select>}</Field>
          <Field label={t('سعر البداية (ريال)', 'Starting price (SAR)')}>{(id) => <Input id={id} type="number" min={1000} step={1000} value={startPrice} onChange={(e) => setStartPrice(e.target.value)} required dir="ltr" className="num" />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('أقل زيادة (ريال)', 'Min increment (SAR)')}>{(id) => <Input id={id} type="number" min={100} step={100} value={minIncrement} onChange={(e) => setMinIncrement(e.target.value)} required dir="ltr" className="num" />}</Field>
            <Field label={t('المدة (أيام)', 'Duration (days)')}>{(id) => <Input id={id} type="number" min={1} max={30} value={days} onChange={(e) => setDays(e.target.value)} required dir="ltr" className="num" />}</Field>
          </div>
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!chosen}><Gavel className="size-4" />{t('ابدأ المزاد', 'Start auction')}</Button>
        </form>
      )}
    </Modal>
  );
}
