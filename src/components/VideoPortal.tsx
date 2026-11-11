// بطولة الموقع: فيديو 4K مضيء بملء الشاشة مع العنوان والأزرار.
// حركة الماوس أو اللمس تميل المشهد وتقرّبه، فيظهر زر دخول الموقع. والنزول يصعد الموقع فوقه.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationFrame, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowDown } from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { usePrefs } from '@/providers/prefs';
import { cn } from '@/lib/utils';

const IDLE_MS = 8000;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));

export function VideoPortal() {
  const { t } = usePrefs();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);
  const lastMove = useRef(0);
  const gyro = useRef(false);
  const inView = useInView(ref);
  const [open, setOpen] = useState(false);
  const [covered, setCovered] = useState(false); // الموقع غطّى الفيديو بالكامل

  const mx = useMotionValue(0), my = useMotionValue(0), target = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 80, damping: 20 }), y = useSpring(my, { stiffness: 80, damping: 20 });
  const depth = useSpring(target, { stiffness: 55, damping: 20 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  // تكبير خفيف فقط حتى تبقى دقة 4K واضحة
  const scale = useTransform([depth, scrollYProgress], ([d, s]: number[]) => 1.05 + d * 0.22 + s * 0.12);
  const rotateY = useTransform(x, [-1, 1], [3, -3]);
  const rotateX = useTransform(y, [-1, 1], [-2, 2]);
  const tx = useTransform(x, [-1, 1], ['1.5%', '-1.5%']);
  const ty = useTransform(y, [-1, 1], ['1%', '-1%']);

  useMotionValueEvent(depth, 'change', (d) => setOpen((o) => (d > 0.3 ? true : d < 0.1 ? false : o)));

  // الفيديو يتوقف خارج الشاشة فقط بعد أن ظهر فعلاً
  useEffect(() => {
    const v = video.current;
    if (!v || reduce) return;
    if (covered) { v.pause(); return; }
    if (!inView) { if (seen.current) v.pause(); return; }
    seen.current = true;
    v.play().catch(() => {});
  }, [inView, covered, reduce]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let last: [number, number] | null = null;
    const move = (px: number, py: number, gain: number) => {
      mx.set(clamp((px / window.innerWidth) * 2 - 1));
      my.set(clamp((py / window.innerHeight) * 2 - 1));
      if (last) target.set(Math.min(1, target.get() + Math.hypot(px - last[0], py - last[1]) * gain));
      last = [px, py];
      lastMove.current = performance.now();
    };
    const onPointer = (e: PointerEvent) => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY, 1 / 1500); };
    const onTouchStart = (e: TouchEvent) => {
      const p = e.touches[0];
      last = null;
      move(p.clientX, p.clientY, 0);
      target.set(Math.max(target.get(), 0.5)); // لمسة واحدة تكفي ليظهر زر الدخول
    };
    const onTouchMove = (e: TouchEvent) => { const p = e.touches[0]; move(p.clientX, p.clientY, 1 / 500); };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      gyro.current = true;
      mx.set(clamp(e.gamma / 25));
      my.set(clamp((e.beta - 45) / 25));
    };
    const check = () => {
      const sec = ref.current;
      if (sec) setCovered(window.scrollY >= sec.offsetHeight - window.innerHeight - 2);
      if (performance.now() - lastMove.current > IDLE_MS) target.set(0);
    };
    const idle = setInterval(check, 300);
    window.addEventListener('scroll', check, { passive: true });
    el.addEventListener('pointermove', onPointer);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    if (!reduce) window.addEventListener('deviceorientation', onTilt);
    return () => {
      clearInterval(idle);
      window.removeEventListener('scroll', check);
      el.removeEventListener('pointermove', onPointer);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, [mx, my, reduce, target]);

  // بدون تفاعل: المشهد يتنفس وحده
  useAnimationFrame((time) => {
    if (covered || reduce || gyro.current || performance.now() - lastMove.current < 2000) return;
    mx.set(Math.sin(time / 2200) * 0.4);
    my.set(Math.cos(time / 2900) * 0.3);
  });

  const enter = () => { const el = ref.current; if (el) window.scrollTo({ top: el.offsetHeight - window.innerHeight, behavior: reduce ? 'auto' : 'smooth' }); };

  return (
    <section ref={ref} className="relative h-[200svh] bg-bg">
      <div ref={stage} className={cn('sticky top-0 h-svh overflow-hidden bg-deep [perspective:1400px]', covered && 'hidden')}>
        {/* لتغيير الفيديو: استبدل public/video/hero-1080.mp4 و hero-720.mp4 (للجوال) و hero-4k.mp4 (للشاشات الكبيرة جداً) */}
        <motion.video ref={video} style={{ scale, rotateX, rotateY, x: tx, y: ty }} className="absolute inset-0 size-full object-cover" autoPlay={!reduce} loop muted playsInline preload="auto" poster="/img/hero-poster-jeddah.jpg" aria-hidden="true">
          <source src="/video/hero-4k.mp4" type="video/mp4" media="(min-width: 2000px)" />
          <source src="/video/hero-720.mp4" type="video/mp4" media="(max-width: 767px)" />
          <source src="/video/hero-1080.mp4" type="video/mp4" />
        </motion.video>
        {/* تظليل أسفل النص فقط، وبقية الفيديو تبقى مضيئة */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/80 via-black/45 to-transparent" />

        <AnimatePresence>
          {!open && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.45 }} className="absolute inset-x-0 bottom-0 z-10 pb-14 md:pb-20">
              <div className="mx-auto max-w-7xl px-5 text-white sm:px-8">
                <h1 className="max-w-4xl text-5xl font-semibold leading-[1.15] [text-shadow:0_2px_24px_rgb(0_0_0/.45)] md:text-7xl">{t('عنوانك العقاري الموثوق', 'A Trusted Property Address')}</h1>
                <p className="mt-4 max-w-2xl text-lg font-medium [text-shadow:0_1px_12px_rgb(0_0_0/.5)] md:text-2xl">{t('صفقتك بضمان من أول رسالة حتى المفتاح', 'Your deal, protected from first message to the key')}</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <LinkButton to="/properties" size="lg" variant="accent">{t('تصفّح العقارات', 'Browse properties')}</LinkButton>
                  <LinkButton to="/signup" size="lg" variant="glass">{t('ابدأ صفقتك', 'Start a deal')}</LinkButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {open && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center pb-16 md:pb-20">
              <motion.button key="enter" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.35 }} onClick={enter}
                className="pointer-events-auto flex items-center gap-2 rounded-xl bg-accent-fill px-8 py-4 text-lg font-semibold text-white transition hover:brightness-110">
                {t('ادخل الموقع', 'Enter the site')}<ArrowDown className="size-4 animate-bounce" />
              </motion.button>
            </div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
