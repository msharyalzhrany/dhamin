// التنبيهات /app/alerts — انخفاض سعر أو عرض جديد على عقار في المفضلة
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, HandCoins, Heart, TrendingDown } from 'lucide-react';
import { ListingTitle } from '@/components/ListingTitle';
import { PropertyImage } from '@/components/PropertyImage';
import { Button, LinkButton } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useApi } from '@/lib/useApi';
import { api, errText } from '@/lib/api';
import { cn } from '@/lib/utils';

type Alert = {
  id: string; kind: 'price_drop' | 'new_offer'; oldPrice: number | null; newPrice: number | null; createdAt: string; read: boolean;
  property: { id: string; title: string; listingType: 'sale' | 'rent' | 'invest'; propertyType: string; district: string; price: number; cover: string | null };
};

export default function Alerts() {
  const { t, lang, money, num, ago } = usePrefs();
  const { data, error, loading, reload } = useApi<{ items: Alert[] }>('/alerts');

  // فتح الصفحة = قراءة. القائمة المعروضة تبقى مميّزة حتى الزيارة القادمة
  useEffect(() => {
    if (data?.items.some((a) => !a.read)) api('/alerts/read', { method: 'POST' }).then(() => window.dispatchEvent(new Event('dhamin:alerts-read'))).catch(() => {});
  }, [data]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight md:text-4xl"><BellRing className="size-8 text-brand-text" />{t('التنبيهات', 'Alerts')}</h1>
        <p className="mt-2 text-muted">{t('تحديثات العقارات التي حفظتها في المفضلة.', 'Updates on the listings you saved.')}</p>
      </header>
      {loading && !data && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>}
      {error != null && !data && <div role="alert" className="rounded-2xl border border-line bg-surface p-8 text-center"><p className="mb-3 font-semibold">{errText(error, lang)}</p><Button variant="outline" onClick={() => reload()}>{t('إعادة المحاولة', 'Try again')}</Button></div>}
      {data && !data.items.length && <EmptyState icon={<Heart className="size-6" />} title={t('لا توجد تنبيهات بعد', 'No alerts yet')} text={t('احفظ عقاراً في المفضلة، وسننبهك إذا نزل سعره أو وصله عرض.', 'Save a listing and we will tell you when its price drops or it gets an offer.')} action={<LinkButton to="/properties">{t('تصفّح العقارات', 'Browse properties')}</LinkButton>} />}
      <ul className="space-y-3">
        {data?.items.map((a) => {
          const drop = a.kind === 'price_drop';
          const pct = drop && a.oldPrice && a.newPrice ? Math.round((1 - a.newPrice / a.oldPrice) * 100) : 0;
          return (
            <li key={a.id}>
              <Link to={`/properties/${a.property.id}`} className={cn('flex gap-3.5 rounded-2xl border bg-surface p-3.5 shadow-card transition hover:border-brand', a.read ? 'border-line' : 'border-brand bg-brand-soft')}>
                <div className="size-20 shrink-0 overflow-hidden rounded-xl"><PropertyImage src={a.property.cover} alt="" /></div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold">
                    {drop ? <TrendingDown className="size-5 text-emerald-600" /> : <HandCoins className="size-5 text-brand-text" />}
                    {drop ? t('انخفض السعر', 'Price dropped') : t('وصل عرض جديد', 'New offer')}
                    {pct > 0 && <span className="num rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white" dir="ltr">-{num(pct)}%</span>}
                    {!a.read && <span className="rounded-full bg-accent-fill px-2 py-0.5 text-xs text-white">{t('جديد', 'New')}</span>}
                  </p>
                  <p className="truncate text-sm text-muted"><ListingTitle p={a.property} /></p>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-sm font-semibold">
                    {drop ? <><span>{t('صار', 'Now')} <span className="num font-bold">{money(a.newPrice!)}</span></span><span className="font-normal text-muted">{t('بدل', 'was')} <s className="num">{money(a.oldPrice!)}</s></span></>
                      : a.newPrice ? <span>{t('مزايدة بـ', 'Bid of')} <span className="num">{money(a.newPrice)}</span></span> : t('قدّم أحد المهتمين عرض صفقة', 'Someone proposed a deal')}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{ago(a.createdAt)}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
