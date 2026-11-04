// اسم العرض حسب لغة الموقع: إذا كان العنوان بلغة أخرى نبنيه من نوع العقار والحي
import { nameOf, useMeta } from '@/providers/meta';
import { usePrefs } from '@/providers/prefs';

type Titled = { title: string; listingType?: string | null; propertyType?: string | null; district?: string | null };
const HAS_ARABIC = /[\u0600-\u06FF]/;

export function useListingTitle() {
  const { lang } = usePrefs();
  const meta = useMeta();
  return (p: Titled) => {
    if (HAS_ARABIC.test(p.title) === (lang === 'ar') || !p.propertyType || !p.district) return p.title;
    const type = nameOf(meta.propertyTypes, p.propertyType, lang);
    const district = nameOf(meta.districts, p.district, lang);
    if (lang === 'ar') return `${type} ${p.listingType === 'rent' ? 'للإيجار' : p.listingType === 'invest' ? 'للاستثمار' : 'للبيع'} في حي ${district}`;
    return p.listingType === 'invest' ? `Investment ${type} in ${district}` : `${type} for ${p.listingType === 'rent' ? 'rent' : 'sale'} in ${district}`;
  };
}

export function ListingTitle({ p }: { p: Titled }) {
  return <>{useListingTitle()(p)}</>;
}
