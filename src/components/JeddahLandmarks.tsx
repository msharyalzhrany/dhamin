// معالم جدة: خمس رسومات مسطحة بدون إطار تتبدّل تلقائياً، ويستطيع الزائر اختيار أي معلم بالنقاط
import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAutoCycle } from '@/lib/useAuto';
import { cn } from '@/lib/utils';
import { usePrefs } from '@/providers/prefs';

const INK = '#4a2f1d', CREAM = '#f6e3c1', CLAY = '#b9532f', WOOD = '#6b4226', SEA = '#5aa7b8', PALE = '#fbf1dc';
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Ground({ y = 440, fill = WOOD }: { y?: number; fill?: string }) {
  return <rect x="50" y={y} width="300" height="12" rx="2" fill={fill} {...line} />;
}
function Waves({ y }: { y: number }) {
  return (
    <g fill="none" stroke={SEA} strokeWidth="4" strokeLinecap="round">
      <path d={`M60 ${y}q15-9 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0`} />
      <path d={`M90 ${y + 16}q15-9 30 0t30 0t30 0t30 0t30 0t30 0t30 0`} />
    </g>
  );
}

// برج جدة: ثلاثة أجنحة تنتهي بقمة مدببة
const JeddahTower = (
  <g>
    <path d="M200 22 L208 150 L222 430 L172 430 L190 150 Z" fill={CLAY} {...line} />
    <path d="M190 150 L172 430 L136 430 Z" fill={CREAM} {...line} />
    <path d="M208 150 L222 430 L264 430 Z" fill={PALE} {...line} />
    <g stroke={INK} strokeWidth="1.5" opacity=".55">
      {[190, 220, 250, 280, 310, 340, 370, 400].map((y) => <path key={y} d={`M${200 - (y - 22) * 0.082} ${y}H${200 + (y - 22) * 0.06}`} />)}
    </g>
    <path d="M118 430h164v10H118z" fill={WOOD} {...line} />
    <Ground />
  </g>
);

// باب مكة: بوابة جدة التاريخية
const BabMakkah = (
  <g>
    <path d="M70 250h260v190H70z" fill={CREAM} {...line} />
    <path d="M70 250v-16h20v10h20v-10h20v10h20v-10h100v10h20v-10h20v10h20v-10h20v16" fill={CREAM} {...line} />
    <path d="M140 440V190h120v250z" fill={CREAM} {...line} />
    <path d="M140 190v-20h20v12h20v-12h40v12h20v-12h20v20" fill={CREAM} {...line} />
    <path d="M162 440V300a38 38 0 0 1 76 0v140z" fill={WOOD} {...line} />
    <path d="M172 440V304a28 28 0 0 1 56 0v136z" fill={CLAY} {...line} />
    <path d="M200 276v164" {...line} />
    <path d="M186 222h28v22h-28z" fill={CLAY} {...line} />
    {[92, 276].map((x) => <path key={x} d={`M${x} 330a16 16 0 0 1 32 0v34h-32z`} fill={WOOD} {...line} />)}
    <Ground />
  </g>
);

// بيت نصيف في جدة التاريخية: رواشين خشبية
const Rowshan = ({ x, y }: { x: number; y: number }) => (
  <g>
    <path d={`M${x} ${y}h52v78h-52z`} fill={CLAY} {...line} />
    <path d={`M${x + 8} ${y - 10}h36l8 10h-52z`} fill={WOOD} {...line} />
    <g stroke={PALE} strokeWidth="2">
      {[14, 26, 38].map((d) => <path key={d} d={`M${x + d} ${y + 8}v62`} />)}
      {[22, 40, 58].map((d) => <path key={d} d={`M${x + 6} ${y + d}h40`} />)}
    </g>
    <path d={`M${x + 4} ${y + 78}h44l-6 10h-32z`} fill={WOOD} {...line} />
  </g>
);
const NaseefHouse = (
  <g>
    <path d="M90 110h220v330H90z" fill={CREAM} {...line} />
    <path d="M90 110V92h16v10h17v-10h17v10h17v-10h17v10h17v-10h17v10h17v-10h17v10h17v-10h17v10h17v-10h16v18" fill={PALE} {...line} />
    <Rowshan x={110} y={140} />
    <Rowshan x={238} y={140} />
    <Rowshan x={174} y={140} />
    <Rowshan x={110} y={262} />
    <Rowshan x={238} y={262} />
    <path d="M174 440V350a26 26 0 0 1 52 0v90z" fill={WOOD} {...line} />
    <path d="M200 324v116" {...line} />
    <Ground />
  </g>
);

// نافورة الملك فهد: عمود ماء شاهق فوق البحر
const Fountain = (
  <g>
    <path d="M200 36C224 88 276 186 292 268c6 32-24 34-32 8-14-52-34-100-54-138v272h-12V138c-20 38-40 86-54 138-8 26-38 24-32-8 16-82 68-180 92-232z" fill={SEA} {...line} />
    <path d="M200 92c-6 40-8 90-8 150h16c0-60-2-110-8-150z" fill={PALE} />
    <g fill={SEA}>
      {[[106, 288], [132, 310], [160, 340], [294, 288], [268, 310], [240, 340]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" />)}
    </g>
    <path d="M160 410h80l14 22H146z" fill={CREAM} {...line} />
    <Waves y={444} />
  </g>
);

// مسجد الرحمة: المسجد العائم على البحر
const RahmaMosque = (
  <g>
    <path d="M198 96V70" {...line} />
    <path d="M198 62a8 8 0 1 0 6 13 10 10 0 1 1-6-13z" fill={CLAY} {...line} />
    <path d="M136 200a62 62 0 0 1 124 0z" fill={SEA} {...line} />
    <path d="M198 96c-8 18-34 26-54 62h108c-20-36-46-44-54-62z" fill={SEA} {...line} />
    <path d="M118 200h160v30H118z" fill={PALE} {...line} />
    <path d="M86 230h224v150H86z" fill={CREAM} {...line} />
    {[108, 164, 220, 276].map((x) => <path key={x} d={`M${x - 16} 360v-62a16 16 0 0 1 32 0v62z`} fill={CLAY} {...line} />)}
    <path d="M86 248h224" {...line} />
    <path d="M316 380V146h24v234z" fill={PALE} {...line} />
    <path d="M312 186h32v12h-32zM316 146l12-34 12 34z" fill={CLAY} {...line} />
    <path d="M70 380h290v12H70z" fill={WOOD} {...line} />
    <g stroke={INK} strokeWidth="5">{[100, 170, 240, 320].map((x) => <path key={x} d={`M${x} 392v30`} />)}</g>
    <Waves y={432} />
  </g>
);

const ITEMS: { art: ReactNode; ar: string; en: string }[] = [
  { art: JeddahTower, ar: 'برج جدة', en: 'Jeddah Tower' },
  { art: BabMakkah, ar: 'باب مكة', en: 'Makkah Gate' },
  { art: NaseefHouse, ar: 'بيت نصيف', en: 'Naseef House' },
  { art: Fountain, ar: 'نافورة الملك فهد', en: 'King Fahd Fountain' },
  { art: RahmaMosque, ar: 'مسجد الرحمة', en: 'Al Rahma Mosque' },
];

export function JeddahLandmarks({ className }: { className?: string }) {
  const { t } = usePrefs();
  const reduce = useReducedMotion();
  const [picked, setPicked] = useState(false);
  const [i, setI] = useAutoCycle(ITEMS.length, 4000, !reduce && !picked);
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative aspect-[400/460] w-full max-w-md">
        <AnimatePresence initial={false}>
          <motion.svg key={i} viewBox="0 0 400 460" role="img" aria-label={t(ITEMS[i].ar, ITEMS[i].en)} className="absolute inset-0 size-full"
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            {ITEMS[i].art}
          </motion.svg>
        </AnimatePresence>
      </div>
      <p className="mt-3 text-xl font-semibold" aria-live="polite">{t(ITEMS[i].ar, ITEMS[i].en)}</p>
      <div className="mt-3 flex gap-1">
        {ITEMS.map((x, n) => (
          <button key={x.en} onClick={() => { setI(n); setPicked(true); }} aria-label={t(x.ar, x.en)} aria-current={n === i || undefined} className="grid size-7 place-items-center">
            <span className={cn('size-2.5 rounded-full transition-colors', n === i ? 'bg-brand' : 'bg-ink/25')} />
          </button>
        ))}
      </div>
    </div>
  );
}
