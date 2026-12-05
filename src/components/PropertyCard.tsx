// بطاقة العقار: صورة، اسم، مواصفات، وسعر واضح — تُستخدم في الرئيسية والتصفح والمفضلة
import { Link } from 'react-router-dom';
import { ListingTitle } from '@/components/ListingTitle';
import { ArrowRight, Bath, BedDouble, Expand, Heart, MapPin, Timer, TrendingUp, Wallet } from 'lucide-react';
import { PropertyImage } from '@/components/PropertyImage';
import { Progress } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { nameOf, useMeta } from '@/providers/meta';
import { cn } from '@/lib/utils';
import type { Property } from '@/lib/types';

export function priceLabel(p: Property, money: (n: number) => string, lang: 'ar' | 'en') {
  if (p.listingType === 'rent') return `${money(p.price)} / ${p.rentPeriod === 'monthly' ? (lang === 'ar' ? 'شهر' : 'mo') : (lang === 'ar' ? 'سنة' : 'yr')}`;
  return money(p.price);
}

export function PropertyCard({ p, onFavorite, className }: { p: Property; onFavorite?: (p: Property) => void; className?: string }) {
  const { t, lang, money, num, L } = usePrefs();
  const meta = useMeta();
  const inv = p.investment;
  const specs = inv
    ? [
        { i: Wallet, v: money(inv.minInvestment), l: t('الحد الأدنى', 'Minimum') },
        { i: Timer, v: `${num(inv.durationMonths)} ${t('شهر', 'mo')}`, l: t('المدة', 'Term') },
        { i: TrendingUp, v: `${num(inv.expectedReturnPct)}%`, l: t('عائد متوقع', 'Return') },
      ]
    : [
        p.bedrooms != null && { i: BedDouble, v: num(p.bedrooms), l: t('غرف', 'Beds') },
        p.bathrooms != null && { i: Bath, v: num(p.bathrooms), l: t('حمامات', 'Baths') },
        !!p.areaSqm && { i: Expand, v: `${num(p.areaSqm)} m²`, l: t('المساحة', 'Area') },
      ].filter(Boolean) as { i: typeof Bath; v: string; l: string }[];
  return (
    <article className={cn('lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card', className)}>
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
        <PropertyImage src={p.cover} alt={p.title} className="transition duration-700 group-hover:scale-105" />
        <span className="absolute start-3 top-3 rounded-lg bg-deep px-3 py-1.5 text-xs font-semibold text-white">{L(meta.listingTypes.find((x) => x.id === p.listingType))}</span>
        {onFavorite && (
          <button type="button" aria-label={t('إضافة للمفضلة', 'Save to favorites')} aria-pressed={!!p.isFavorite} onClick={() => onFavorite(p)}
            className="absolute end-3 top-3 z-10 grid size-10 place-items-center rounded-lg bg-white text-deep shadow transition hover:scale-105">
            <Heart className={cn('size-5', p.isFavorite && 'fill-brand text-brand')} />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-lg font-semibold leading-snug"><Link to={`/properties/${p.id}`} className="after:absolute after:inset-0"><ListingTitle p={p} /></Link></h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 shrink-0 text-brand-text" />{nameOf(meta.districts, p.district, lang)}، {L(meta.city)} · {L(meta.propertyTypes.find((x) => x.id === p.propertyType))}</p>
        {specs.length > 0 && (
          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {specs.map(({ i: I, v, l }) => <div key={l} className="flex items-center gap-1.5 text-sm"><I className="size-4 text-brand-text" /><dt className="sr-only">{l}</dt><dd className="num font-semibold">{v}</dd></div>)}
          </dl>
        )}
        {inv && <div className="mt-4"><div className="mb-1.5 flex justify-between text-xs"><span className="text-muted">{t('نسبة التغطية', 'Coverage')}</span><span className="num font-bold">{inv.progressPct}%</span></div><Progress value={inv.progressPct} hatched={false} /></div>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div>
            {inv && <p className="text-xs text-muted">{t('قيمة العقار', 'Property value')}</p>}
            <p className="num text-xl font-bold text-price">{priceLabel(p, money, lang)}</p>
          </div>
          <ArrowRight className="size-5 text-muted transition group-hover:text-brand-text rtl:rotate-180" />
        </div>
      </div>
    </article>
  );
}
