// خط زمني يُرسم مع التمرير — مأخوذ من scroll-timeline (21st.dev) ومُكيَّف:
//  • يعمل مع RTL  • ألوان الهوية  • motion بدل مستمع التمرير  • يحترم تقليل الحركة
import { useRef, useState, type ComponentType } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

type Step = { icon: ComponentType<{ className?: string }>; title: string; text: string };

export function ScrollTimeline({ steps }: { steps: readonly Step[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const [reached, setReached] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 65%', 'end 65%'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  useMotionValueEvent(scrollYProgress, 'change', (p) => setReached(p * (steps.length - 1) + 0.25));
  const center = 'start-6 -translate-x-1/2 rtl:translate-x-1/2 md:start-1/2';

  return (
    <ol ref={ref} className="relative space-y-10 md:space-y-4">
      <span aria-hidden className={cn('absolute inset-y-0 w-px bg-line', center)} />
      <motion.span aria-hidden style={{ scaleY: reduce ? 1 : scaleY }} className={cn('absolute inset-y-0 w-0.5 origin-top bg-brand', center)} />
      {steps.map(({ icon: I, title, text }, i) => {
        const on = reduce || i <= reached;
        return (
          <li key={title} className="relative grid ps-16 md:grid-cols-2 md:gap-24 md:ps-0">
            <span className={cn('absolute top-5 z-10 grid size-12 place-items-center rounded-full border transition-all duration-500', center, on ? 'scale-110 border-brand bg-brand text-on-brand' : 'border-line bg-surface text-muted')}><I className="size-5" /></span>
            <div className={cn('rounded-2xl border border-line bg-surface p-6 shadow-card transition-all duration-700', i % 2 ? 'md:col-start-2' : 'md:col-start-1', on ? 'opacity-100' : 'translate-y-5 opacity-60')}>
              <span className="num text-sm font-bold text-brand-text">0{i + 1}</span>
              <h3 className="mt-1 text-xl font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
