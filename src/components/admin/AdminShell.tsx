// هيكل لوحة الإدارة: شريط جانبي داكن بأقسام المنصة + شريط علوي. حساب الأدمن يدير فقط، فلا يرى صفحات الأعضاء.
import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Building2, ExternalLink, Flag, Handshake, LayoutDashboard, LifeBuoy, LogOut, Menu, UserCheck, UserRound, Users, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/Avatar';
import { DisplayMenu, LangSwitch } from '@/components/PrefsMenu';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export const ADMIN_SECTIONS = [
  { id: 'overview', icon: LayoutDashboard, ar: 'نظرة عامة', en: 'Overview', group: 0 },
  { id: 'reports', icon: Flag, ar: 'البلاغات', en: 'Reports', group: 1 },
  { id: 'tickets', icon: LifeBuoy, ar: 'تذاكر الدعم', en: 'Support tickets', group: 1 },
  { id: 'advisors', icon: UserCheck, ar: 'طلبات المستشارين', en: 'Advisor requests', group: 1 },
  { id: 'users', icon: Users, ar: 'المستخدمون', en: 'Users', group: 2 },
  { id: 'properties', icon: Building2, ar: 'الإعلانات', en: 'Listings', group: 2 },
  { id: 'deals', icon: Handshake, ar: 'الصفقات', en: 'Deals', group: 2 },
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number]['id'];
const GROUPS = [['لوحة القيادة', 'Dashboard'], ['تحتاج متابعة', 'Needs attention'], ['إدارة المنصة', 'Platform']];

type Badges = { reports: number; tickets: number; advisors: number };

export function AdminShell() {
  const { t, num, date } = usePrefs();
  const { user, me, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const [badges, setBadges] = useState<Badges | null>(null);
  const onAdmin = loc.pathname === '/app/admin';
  const section = ADMIN_SECTIONS.find((s) => s.id === params.get('s')) ?? ADMIN_SECTIONS[0];

  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [loc.pathname, loc.search]);
  useEffect(() => {
    let alive = true;
    const load = () => api<Badges>('/admin/badges').then((r) => alive && setBadges(r)).catch(() => {});
    load();
    const id = setInterval(load, 20000);
    window.addEventListener('dhamin:admin-changed', load);
    return () => { alive = false; clearInterval(id); window.removeEventListener('dhamin:admin-changed', load); };
  }, []);

  // الأدمن يدخل أيضاً صفحة تعديل أي إعلان
  if (!onAdmin && loc.pathname !== '/app/profile' && !/^\/app\/properties\/[^/]+\/edit$/.test(loc.pathname)) return <Navigate to="/app/admin" replace />;

  const item = 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors';
  const sidebar = (
    <div data-admin-side className="flex h-full flex-col gap-5 overflow-y-auto p-4">
      <div className="flex items-center justify-between px-2 pt-1">
        <Link to="/app/admin" aria-label={t('لوحة إدارة ضامن', 'Dhamin admin')} className="flex flex-col items-start gap-1">
          <Logo className="h-10 text-white" />
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold tracking-wide">{t('لوحة الإدارة', 'Admin console')}</span>
        </Link>
        <button className="grid size-9 place-items-center rounded-lg hover:bg-white/10 lg:hidden" onClick={() => setDrawer(false)} aria-label={t('إغلاق', 'Close')}><X className="size-5" /></button>
      </div>
      <nav className="flex flex-1 flex-col gap-5">
        {GROUPS.map((g, gi) => (
          <div key={g[1]}>
            <p className="mb-1.5 px-3 text-xs font-semibold text-white/50">{t(g[0], g[1])}</p>
            <div className="flex flex-col gap-0.5">
              {ADMIN_SECTIONS.filter((s) => s.group === gi).map((s) => {
                const active = onAdmin && section.id === s.id;
                const n = badges?.[s.id as keyof Badges];
                return (
                  <Link key={s.id} to={s.id === 'overview' ? '/app/admin' : `/app/admin?s=${s.id}`} aria-current={active ? 'page' : undefined} className={cn(item, active ? 'bg-white text-deep shadow-card' : 'text-white/85 hover:bg-white/10')}>
                    <s.icon className="size-[1.15rem]" /><span className="flex-1">{t(s.ar, s.en)}</span>
                    {!!n && <span className="num grid min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{num(n)}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-1 sm:hidden"><LangSwitch /><DisplayMenu /></div>
      <div className="flex flex-col gap-0.5 border-t border-white/15 pt-3">
        <Link to="/app/profile" className={cn(item, 'hover:bg-white/10')}><UserRound className="size-[1.15rem]" />{t('ملفي الشخصي', 'My profile')}</Link>
        <Link to="/" className={cn(item, 'hover:bg-white/10')}><ExternalLink className="size-[1.15rem]" />{t('الموقع العام', 'Public site')}</Link>
        <button onClick={async () => { await signOut(); nav('/'); }} className={cn(item, 'hover:bg-white/10')}><LogOut className="size-[1.15rem]" />{t('تسجيل الخروج', 'Sign out')}</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-2 lg:ps-72">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-72 lg:block">{sidebar}</aside>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-[80] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="absolute inset-y-0 start-0 w-72 max-w-[85vw]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{sidebar}</motion.aside>
          </div>
        )}
      </AnimatePresence>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:px-8">
        <button className="grid size-10 place-items-center rounded-lg hover:bg-surface-2 lg:hidden" onClick={() => setDrawer(true)} aria-label={t('القائمة', 'Menu')}><Menu className="size-6" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold leading-tight">{onAdmin ? t(section.ar, section.en) : t('ملفي الشخصي', 'My profile')}</p>
          <p className="truncate text-xs text-muted">{date(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', calendar: 'gregory' })}</p>
        </div>
        <div className="hidden items-center gap-1 sm:flex"><LangSwitch /><DisplayMenu /></div>
        <Link to="/app/profile" className="flex items-center gap-2.5 rounded-full border border-line py-1 pe-1 ps-1 sm:ps-4" aria-label={t('ملفي', 'Profile')}>
          <span className="hidden text-end sm:block"><span className="block text-sm font-bold leading-tight">{user?.name}</span><span className="block text-xs text-muted">{t('مدير المنصة', 'Platform admin')}</span></span>
          <Avatar name={user?.name} src={me?.profile.avatarUrl} className="size-10" />
        </Link>
      </header>

      <main className="px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
    </div>
  );
}
