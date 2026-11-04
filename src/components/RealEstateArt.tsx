// رسومات الهوية العقارية: خط أفق المدينة يُرسم عند الظهور + ختم ضامن الدوّار
import { useId } from 'react';
import { motion } from 'motion/react';
import { LogoMark } from '@/components/Logo';
import { usePrefs } from '@/providers/prefs';
import { cn } from '@/lib/utils';

// خط أفق جدة: كل معلم مرسوم بأوامر نسبية تبدأ وتنتهي على الأرض، والمسافات بينها متساوية وتُحسب تلقائياً.
// الرسم مبسّط للتعرّف على الشكل وليس مخططاً هندسياً. holes: فتحات بصيغة [بعد أفقي، ارتفاع، مسار].
const LANDMARKS: { w: number; d: string; holes?: [number, number, string][] }[] = [
  // صالة الحجاج في مطار الملك عبدالعزيز: خيام متتالية
  { w: 170, d: 'v-30' + 'q8-4 17-30q9 26 17 30'.repeat(5) + 'v30' },
  // البنك الأهلي: برج مستقيم تخترقه فتحات
  { w: 80, d: 'v-148h80v148', holes: [[23, 72, 'h34v30h-34z'], [23, 124, 'h34v30h-34z']] },
  // بيت نصيف: جدار بشرفات ورواشين
  { w: 110, d: 'v-72h7' + 'h8v6h8v-6'.repeat(6) + 'h7v72', holes: [18, 49, 80].flatMap((x) => [[x, 142, 'h12v20h-12z'], [x, 170, 'h12v20h-12z']] as [number, number, string][]) },
  // نافورة الملك فهد: عمود ماء ينفتح من الأعلى
  { w: 94, d: 'h41l3-88c-20 16-31 46-35 62c-3 10-11 7-9-3c6-35 33-81 47-137c14 56 41 102 47 137c2 10-6 13-9 3c-4-16-15-46-35-62l3 88h41' },
  // برج جدة: ثلاثة أجنحة تنتهي بقمة مدببة، وهو الأعلى
  { w: 110, d: 'l34-128l6 20l13-90l13 68l8 30l36 100' },
  // مسجد الرحمة: قبة وهلال ومئذنة
  { w: 108, d: 'v-40h16c0-24 24-32 28-50v-14v14c4 18 28 26 28 50h16v40h6v-90l7-24l7 24v90', holes: [[22, 200, 'v-22a9 9 0 0 1 18 0v22z'], [48, 200, 'v-22a9 9 0 0 1 18 0v22z']] },
  // برج طريق الملك: واجهة منحنية وسارية
  { w: 84, d: 'v-142l12-4v-30l4 30c32 8 58 32 68 146' },
  // باب مكة: بوابة بشرفات بين برجين
  { w: 142, d: 'v-42h7v6h7v-6h7v6h7v-6h7v42h8v-60' + 'h8v7h8v-7'.repeat(3) + 'h8v60h8v-42h7v6h7v-6h7v6h7v-6h7v42', holes: [[58, 200, 'v-24a13 13 0 0 1 26 0v24z']] },
  // سارية جدة: سارية شاهقة بعلم
  { w: 44, d: 'v-172h44v26h-40v146h40' },
];
const GAP = (1600 - LANDMARKS.reduce((sum, l) => sum + l.w, 0)) / (LANDMARKS.length + 1);
const OUTLINE = `M0 200${LANDMARKS.map((l) => `h${GAP}${l.d}`).join('')}h${GAP}`;
const HOLES = LANDMARKS.flatMap((l, i) => {
  const x = GAP * (i + 1) + LANDMARKS.slice(0, i).reduce((sum, p) => sum + p.w, 0);
  return (l.holes ?? []).map(([dx, y, d]) => `M${x + dx} ${y}${d}`);
}).join('');

export function Skyline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1600 204" fill="none" aria-hidden="true" className={cn('aspect-[1600/204] w-full', className)}>
      {/* تعبئة تحت الخط حتى تتبع حدود القسم الذي فوقها شكل المباني */}
      <path d={`${OUTLINE}V204H0Z${HOLES}`} fillRule="evenodd" className="fill-deep" />
      <motion.path d={OUTLINE + HOLES} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 2.4, ease: 'easeInOut' }} />
    </svg>
  );
}

export function Seal({ text, className }: { text: string; className?: string }) {
  const { lang } = usePrefs();
  const id = `seal-${useId().replace(/[^a-z0-9]/gi, '')}`;
  return (
    <div aria-hidden="true" className={cn('relative grid size-36 place-items-center', className)}>
      <svg viewBox="0 0 200 200" className="seal-spin absolute inset-0 size-full text-brand-text">
        <defs><path id={id} d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0" /></defs>
        <circle cx="100" cy="100" r="96" fill="none" stroke="var(--accent)" strokeWidth="2" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 5" />
        {/* العربي يبدأ من نهاية المسار، وبدون textLength حتى لا تنفصل الحروف */}
        <text fontSize={lang === 'ar' ? 23 : 15} fontWeight="700" fill="currentColor">
          {lang === 'ar' ? <textPath href={`#${id}`} startOffset="100%">{text}</textPath> : <textPath href={`#${id}`} textLength="480">{text}</textPath>}
        </text>
      </svg>
      <LogoMark className="size-14" />
    </div>
  );
}
