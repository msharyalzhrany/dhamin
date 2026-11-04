// شعار ضامن: الملفان في public/brand شفافان ويأخذان لون النص الحالي (قناع CSS)، فيعمل على الفاتح والداكن.
import { cn } from '@/lib/utils';

/** أيقونة العمارة فقط، للمساحات الصغيرة. tile = مربع كحلي خلفها */
export function LogoMark({ className, tile = false }: { className?: string; tile?: boolean }) {
  const mark = <span aria-hidden="true" className={cn('logo-mask logo-mask-mark block aspect-[324/366] h-full bg-current', tile && 'text-white')} />;
  return (
    <span aria-hidden="true" className={cn('inline-grid size-9 shrink-0 place-items-center text-brand-text', tile && 'rounded-xl bg-deep p-[18%]', className)}>{mark}</span>
  );
}

/** الشعار الكامل. غيّر الحجم بكلاس الارتفاع مثل h-14 */
export function Logo({ className }: { className?: string }) {
  return <span role="img" aria-label="Dhamin" className={cn('logo-mask logo-mask-full inline-block aspect-[644/216] h-12 bg-current align-middle', className)} />;
}
