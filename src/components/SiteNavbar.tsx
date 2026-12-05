// شريط التنقل العام — مأخوذ من navbar2 (قوائم كبيرة Mega Menu + تحويل اللغة) ومُكيَّف:
// عربي/إنجليزي، RTL، ألوان الهوية، وزر الدخول/اللوحة حسب حالة المستخدم.
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useScroll } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronDown, LayoutDashboard, LogOut, Menu, Phone, X } from 'lucide-react';
import { CONTACT } from '@/lib/contact';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/Avatar';
import { DisplayMenu, LangSwitch } from '@/components/PrefsMenu';
import { buttonStyles } from '@/components/ui/button';
import { Badge } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { cn } from '@/lib/utils';

type Auth = 'guest' | 'user'; // guest = يظهر لغير المسجّل فقط، user = للمسجّل فقط
type MenuLink = { ar: string; en: string; to: string; badge?: { ar: string; en: string }; auth?: Auth };
type Mega = { id: string; ar: string; en: string; cols: { ar: string; en: string; links: MenuLink[]; auth?: Auth }[] };

const MEGA: Mega[] = [
  {
    id: 'properties', ar: 'العقارات', en: 'Properties',
    cols: [
      { ar: 'تصفّح', en: 'Browse', links: [
        { ar: 'عقارات للبيع', en: 'For sale', to: '/properties?listingType=sale' },
        { ar: 'عقارات للإيجار', en: 'For rent', to: '/properties?listingType=rent' },
        { ar: 'فرص استثمارية', en: 'Investment', to: '/invest' },
        { ar: 'كل العقارات', en: 'All properties', to: '/properties' },
        { ar: 'أضف عقارك', en: 'List your property', to: '/app/properties/new' },
      ] },
      { ar: 'حسب النوع', en: 'By type', links: [
        { ar: 'فلل', en: 'Villas', to: '/properties?propertyType=villa' },
        { ar: 'شقق', en: 'Apartments', to: '/properties?propertyType=apartment' },
        { ar: 'أراضي', en: 'Land', to: '/properties?propertyType=land' },
        { ar: 'عمائر', en: 'Buildings', to: '/properties?propertyType=building' },
        { ar: 'محلات ومكاتب', en: 'Shops & offices', to: '/properties?usage=commercial' },
      ] },
      { ar: 'أحياء مطلوبة', en: 'Popular districts', links: [
        { ar: 'الروضة', en: 'Al Rawdah', to: '/properties?district=al-rawdah' },
        { ar: 'الشاطئ', en: 'Al Shati', to: '/properties?district=al-shati' },
        { ar: 'الحمراء', en: 'Al Hamra', to: '/properties?district=al-hamra' },
        { ar: 'أبحر الشمالية', en: 'Obhur North', to: '/properties?district=obhur-north' },
      ] },
    ],
  },
  {
    id: 'invest', ar: 'الاستثمار', en: 'Investing',
    cols: [
      { ar: 'فرص', en: 'Opportunities', links: [
        { ar: 'الفرص الاستثمارية', en: 'Investment opportunities', to: '/invest' },
        { ar: 'المزادات', en: 'Auctions', to: '/auctions' },
      ] },
      { ar: 'أدوات', en: 'Tools', links: [
        { ar: 'محاكي العائد', en: 'Return simulator', to: '/invest#simulator' },
        { ar: 'كيف يعمل الاستثمار', en: 'How investing works', to: '/#how' },
      ] },
      { ar: 'ابدأ', en: 'Get started', links: [
        { ar: 'أضف فرصة استثمارية', en: 'List an opportunity', to: '/app/properties/new' },
        { ar: 'إنشاء حساب', en: 'Create account', to: '/signup', auth: 'guest' },
        { ar: 'لوحتي', en: 'My dashboard', to: '/app', auth: 'user' },
      ] },
    ],
  },
  {
    id: 'about', ar: 'عن ضامن', en: 'About',
    cols: [
      { ar: 'كيف نضمن صفقتك', en: 'How we protect you', links: [
        { ar: 'خطوات الصفقة', en: 'Deal steps', to: '/#how' },
        { ar: 'العقد والتوقيع الإلكتروني', en: 'Contract & e-signature', to: '/#trust' },
        { ar: 'الأسئلة الشائعة', en: 'FAQ', to: '/#faq' },
      ] },
      { ar: 'الاستشارات', en: 'Consulting', links: [
        { ar: 'استشر مستشاراً مرخّصاً', en: 'Ask a licensed advisor', to: '/consult' },
        { ar: 'انضم كمستشار', en: 'Join as an advisor', to: '/signup?role=advisor', auth: 'guest' },
        { ar: 'انضم كمستشار', en: 'Join as an advisor', to: '/app/consult/apply', auth: 'user' },
      ] },
      { ar: 'الدعم', en: 'Support', links: [
        { ar: 'تواصل مع الدعم', en: 'Contact support', to: '/#contact', auth: 'guest' },
        { ar: 'تواصل مع الدعم', en: 'Contact support', to: '/app/support', auth: 'user' },
        { ar: 'المساعد الذكي', en: 'AI assistant', to: '/#faq' },
      ] },
      { ar: 'حسابك', en: 'Your account', auth: 'guest', links: [
        { ar: 'تسجيل الدخول', en: 'Sign in', to: '/login' },
        { ar: 'إنشاء حساب', en: 'Sign up', to: '/signup' },
      ] },
      { ar: 'حسابك', en: 'Your account', auth: 'user', links: [
        { ar: 'لوحتي', en: 'My dashboard', to: '/app' },
        { ar: 'عقاراتي', en: 'My properties', to: '/app/properties' },
        { ar: 'الرسائل', en: 'Messages', to: '/app/messages' },
        { ar: 'صفقاتي', en: 'My deals', to: '/app/deals' },
        { ar: 'المفضلة', en: 'Favorites', to: '/app/favorites' },
      ] },
    ],
  },
];


export function SiteNavbar() {
  const { t, lang } = usePrefs();
  const { user, me, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState<string | null>(null);
  const [section, setSection] = useState<string | null>(null); // القسم المفتوح داخل القائمة
  const [mobile, setMobile] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const show = (a?: Auth) => !a || (a === 'user') === !!user;
  const megaFor = (m: Mega): Mega => ({ ...m, cols: m.cols.filter((c) => show(c.auth)).map((c) => ({ ...c, links: c.links.filter((l) => show(l.auth) && !(me?.isAdmin && l.to === '/app/properties/new')) })).filter((c) => c.links.length) });

  useEffect(() => { setOpen(null); setMobile(false); setUserMenu(false); }, [loc.pathname, loc.search, loc.hash]);
  useEffect(() => setSection(null), [open]);
  useEffect(() => {
    const fn = () => { setScrolled(window.scrollY > 24); };
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

    const toContact = () => { setMobile(false); document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }); };
    const clear = !scrolled && !mobile; // شفاف في أعلى الصفحة
    const light = clear && ['/', '/properties', '/invest', '/auctions', '/consult'].includes(loc.pathname); // نص أبيض فوق الفيديو ورؤوس الصفحات الغامقة
    const rowBtn = 'relative flex items-center gap-1 px-4 py-2 text-base font-medium transition-colors';
    const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <header className={cn('@container fixed inset-x-0 top-0 z-50 border-b transition-all duration-300', clear ? 'border-transparent bg-transparent' : 'border-line bg-surface shadow-md', light && 'bg-gradient-to-b from-black/55 to-transparent')}>
      <div onMouseLeave={() => setOpen(null)} className="relative mx-auto w-full max-w-[90rem]">
        <motion.span aria-hidden style={{ scaleX: scrollYProgress }} className={cn('absolute inset-x-0 -bottom-px h-0.5 origin-left bg-accent rtl:origin-right', clear && 'hidden')} />
        <motion.div layout transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="text-ink">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
            <Link to="/" className="shrink-0" aria-label={t('ضامن — الرئيسية', 'Dhamin — Home')}><Logo className={cn('h-[min(3.5rem,56px,calc((100cqw-12rem)/2.98))]', light ? 'text-white' : 'text-ink')} /></Link>

            <nav className="hidden items-center gap-1 @5xl:flex" aria-label="main">
              {MEGA.map((m) => {
                const mm = megaFor(m);
                const isOpen = open === m.id;
                return (
                  <div key={m.id} className="relative" onMouseEnter={() => setOpen(m.id)} onMouseLeave={() => setOpen(null)}>
                    <button onClick={() => setOpen((c) => (c === m.id ? null : m.id))} aria-expanded={isOpen}
                      className={cn(rowBtn, light ? 'text-white hover:text-white/80' : isOpen ? 'text-brand-text' : 'text-ink hover:text-brand-text')}>
                      {isOpen && <motion.span layoutId="nav-pill" className="absolute inset-x-3 -bottom-0.5 h-0.5 bg-accent" transition={{ type: 'spring', damping: 30, stiffness: 380 }} />}
                      <span className="relative">{lang === 'ar' ? m.ar : m.en}</span>
                      <ChevronDown className={cn('relative size-4 transition-transform duration-300', isOpen && 'rotate-180')} />
                    </button>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.15 }}
                          className="absolute start-1/2 top-full z-30 mt-3 max-h-[75vh] w-72 -translate-x-1/2 overflow-y-auto rounded-2xl border border-line bg-surface p-2 text-ink shadow-card before:absolute before:inset-x-0 before:-top-4 before:h-4 before:content-[''] rtl:translate-x-1/2">
                          {mm.cols.map((col, ci) => {
                            const key = col.en + ci;
                            const expanded = section === key;
                            return (
                              <div key={key} className={cn(ci > 0 && 'border-t border-line')}>
                                <button onClick={() => setSection(expanded ? null : key)} aria-expanded={expanded} className={cn('flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-start text-base font-semibold transition-colors hover:bg-brand-soft hover:text-brand-text', expanded && 'text-brand-text')}>
                                  {lang === 'ar' ? col.ar : col.en}
                                  <ChevronDown className={cn('size-4 shrink-0 transition-transform duration-300', expanded && 'rotate-180')} />
                                </button>
                                {expanded && (
                                  <div className="pb-2">
                                    {col.links.map((l) => (
                                      <Link key={l.to + l.en} to={l.to} className="flex items-center justify-between gap-2 rounded-xl px-5 py-2 text-sm font-medium text-muted transition-colors hover:bg-brand-soft hover:text-brand-text">
                                        {lang === 'ar' ? l.ar : l.en}
                                        {l.badge && <Badge tone="dark">{lang === 'ar' ? l.badge.ar : l.badge.en}</Badge>}
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
              <NavLink to="/auctions" className={({ isActive }) => cn(rowBtn, light ? 'text-white hover:text-white/80' : isActive ? 'text-brand-text' : 'text-ink hover:text-brand-text')}>
                {t('المزادات', 'Auctions')}
              </NavLink>
              <NavLink to="/consult" className={({ isActive }) => cn(rowBtn, light ? 'text-white hover:text-white/80' : isActive ? 'text-brand-text' : 'text-ink hover:text-brand-text')}>
                {t('الاستشارات', 'Consulting')}
              </NavLink>
            </nav>

            <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
              <button onClick={toContact} aria-label={t('تواصل معنا', 'Contact us')} className={cn('me-1 grid size-10 place-items-center rounded-full transition-colors', light ? 'text-white hover:bg-white/15' : 'text-ink hover:bg-surface-2')}><Phone className="size-5" /></button>
              <LangSwitch dark={light} />
              <DisplayMenu dark={light} />
              {user ? (
                <div className="relative ms-1">
                  <button onClick={() => setUserMenu((v) => !v)} className={cn('flex items-center gap-2 rounded-full border py-1 pe-3 ps-1 text-sm font-semibold transition-colors', light ? 'border-white/40 bg-transparent text-white hover:bg-white/10' : 'border-line bg-surface-2 hover:bg-line')}>
                    <Avatar name={user.name} src={me?.profile.avatarUrl} className="size-8" />
                    {user.name.split(' ')[0]}
                  </button>
                  <AnimatePresence>
                    {userMenu && (
                      <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                        className="absolute end-0 top-full mt-2 w-52 rounded-2xl border border-line bg-surface p-1.5 shadow-card">
                        <Link to="/app" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface-2"><LayoutDashboard className="size-4" />{t('لوحتي', 'My dashboard')}</Link>
                        <button onClick={async () => { await signOut(); nav('/'); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface-2"><LogOut className="size-4" />{t('تسجيل الخروج', 'Sign out')}</button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <>
                  <span aria-hidden className={cn('mx-1 h-6 w-px', light ? 'bg-white/40' : 'bg-line')} />
                  <Link to="/login" className={buttonStyles('ghost', 'sm', light ? 'text-white hover:bg-white/15' : undefined)}>{t('دخول', 'Sign in')}</Link>
                  <Link to="/signup" className={buttonStyles('ghost', 'sm', cn('group gap-2', light && 'text-white hover:bg-white/15'))}>{t('ابدأ الآن', 'Get started')}<Arrow className="size-4 transition-transform group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5" /></Link>
                </>
              )}
            </div>

            <div className={cn('flex items-center gap-1 @5xl:hidden', light && 'text-white')}>
              <LangSwitch dark={light} className="lg:hidden" />
              <button onClick={() => setMobile((v) => !v)} aria-label={t('القائمة', 'Menu')} aria-expanded={mobile} className="grid size-10 place-items-center rounded-full hover:bg-surface-2">
                {mobile ? <X className="size-6" /> : <Menu className="size-6" />}
              </button>
            </div>
          </div>

          {/* قائمة الجوال */}
          <AnimatePresence initial={false}>
            {mobile && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="max-h-[75vh] overflow-y-auto @5xl:hidden">
                <div className="flex flex-col gap-1 px-5 pb-6">
                  {MEGA.map((m) => (
                    <div key={m.id}>
                      <button onClick={() => setOpen((c) => (c === m.id ? null : m.id))} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-base font-medium hover:bg-surface-2">
                        {lang === 'ar' ? m.ar : m.en}
                        <ChevronDown className={cn('size-4 transition-transform', open === m.id && 'rotate-180')} />
                      </button>
                      {open === m.id && (
                        <div className="ms-3 flex flex-col gap-3 border-s border-line ps-4 py-2">
                          {megaFor(m).cols.flatMap((c) => c.links).map((l) => (
                            <Link key={l.to} to={l.to} className="flex items-center gap-2 text-sm text-muted hover:text-ink">{lang === 'ar' ? l.ar : l.en}{l.badge && <Badge tone="dark">{lang === 'ar' ? l.badge.ar : l.badge.en}</Badge>}</Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <Link to="/auctions" className="rounded-xl px-3 py-3 text-base font-medium hover:bg-surface-2">{t('المزادات', 'Auctions')}</Link>
                  <Link to="/consult" className="rounded-xl px-3 py-3 text-base font-medium hover:bg-surface-2">{t('الاستشارات', 'Consulting')}</Link>
                  <div className="mt-2 flex items-center justify-between border-t border-line pt-4"><span className="text-sm text-muted">{t('المظهر وحجم الخط', 'Appearance & text size')}</span><DisplayMenu /></div>
                  <button onClick={toContact} className="mt-3 flex items-center gap-2 border-t border-line pt-4 text-start font-semibold"><Phone className="size-4" />{t('تواصل معنا', 'Contact us')}</button>
                  <div className="mt-3 flex flex-col gap-2 border-t border-line pt-4">
                    {user ? (
                      <>
                        <Link to="/app" className={buttonStyles('primary', 'md')}>{t('لوحتي', 'My dashboard')}</Link>
                        <button onClick={async () => { await signOut(); nav('/'); }} className={buttonStyles('outline', 'md')}>{t('تسجيل الخروج', 'Sign out')}</button>
                      </>
                    ) : (
                      <>
                        <Link to="/login" className={buttonStyles('outline', 'md')}>{t('دخول', 'Sign in')}</Link>
                        <Link to="/signup" className={buttonStyles('primary', 'md')}>{t('ابدأ الآن', 'Get started')}</Link>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </header>
  );
}
