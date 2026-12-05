// هيكل لوحة المستخدم: شريط جانبي + شريط علوي. كل صفحات /app تُعرض داخل <Outlet/>
import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ExternalLink, Gavel, MessagesSquare, ShieldCheck, Handshake, Heart, Home, LayoutDashboard, LifeBuoy, LogOut, Menu, MessageSquare, Plus, UserRound, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { AdminShell } from '@/components/admin/AdminShell';
import { Avatar } from '@/components/Avatar';
import { DisplayMenu, LangSwitch } from '@/components/PrefsMenu';
import { AssistantWidget } from '@/components/AssistantWidget';
import { buttonStyles } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export function RequireAuth() {
  const { user, me, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner className="size-8" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return me?.isAdmin ? <AdminShell /> : <AppLayout />;
}

function useUnread() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api<{ items: { unread: number }[] }>('/conversations').then((r) => alive && setN(r.items.reduce((s, c) => s + c.unread, 0))).catch(() => {});
    load();
    const id = setInterval(load, 15000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return n;
}

function useAlertCount(path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api<{ unread: number }>('/alerts').then((r) => alive && setN(r.unread)).catch(() => {});
    load();
    const id = setInterval(load, 15000);
    window.addEventListener('dhamin:alerts-read', load);
    return () => { alive = false; clearInterval(id); window.removeEventListener('dhamin:alerts-read', load); };
  }, [path]);
  return n;
}

function AppLayout() {
  const { t, num } = usePrefs();
  const { user, me, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const unread = useUnread();
  const alertCount = useAlertCount(loc.pathname);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const groups = [
    { label: t('الرئيسية', 'Overview'), items: [
      { to: '/app', end: true, icon: LayoutDashboard, label: t('لوحة التحكم', 'Dashboard') },
      { to: '/app/messages', icon: MessageSquare, label: t('الرسائل', 'Messages'), badge: unread },
      { to: '/app/alerts', icon: Bell, label: t('التنبيهات', 'Alerts'), badge: alertCount },
      { to: '/app/consult', icon: MessagesSquare, label: t('الاستشارات', 'Consultations'), badge: me?.consultRequests },
    ] },
    { label: t('أعمالي', 'My business'), items: [
      { to: '/app/properties', icon: Home, label: t('عقاراتي', 'My properties') },
      { to: '/app/deals', icon: Handshake, label: t('الصفقات', 'Deals') },
      { to: '/app/auctions', icon: Gavel, label: t('المزادات', 'Auctions') },
      { to: '/app/favorites', icon: Heart, label: t('المفضلة', 'Favorites') },
    ] },
    { label: t('الحساب', 'Account'), items: [
      { to: '/app/profile', icon: UserRound, label: t('ملفي الشخصي', 'My profile') },
      { to: '/app/support', icon: LifeBuoy, label: t('الدعم', 'Support') },
    ] },
  ] as { label: string; items: { to: string; end?: boolean; icon: typeof Home; label: string; badge?: number }[] }[];
  const current = groups.flatMap((g) => g.items).filter((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to))).pop();

  const meter = (label: string, v: number, max: number) => (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-muted"><span>{label}</span><span className="num font-semibold text-ink">{num(v)} / {num(max)}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.min(100, (v / Math.max(1, max)) * 100)}%` }} /></div>
    </div>
  );

  const sidebar = (
    <div className="flex h-full flex-col gap-5 overflow-y-auto border-e border-line bg-surface p-4">
      <div className="flex items-center justify-between px-2 pt-1">
        <Link to="/" aria-label={t('ضامن — الرئيسية', 'Dhamin — Home')}><Logo className="text-ink" /></Link>
        <button className="grid size-9 place-items-center rounded-lg hover:bg-surface-2 lg:hidden" onClick={() => setDrawer(false)} aria-label={t('إغلاق', 'Close')}><X className="size-5" /></button>
      </div>
      <nav className="flex flex-1 flex-col gap-5">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="mb-1.5 px-3 text-xs font-semibold text-muted">{g.label}</p>
            <div className="flex flex-col gap-0.5">
              {g.items.map(({ to, icon: I, label, badge, end }) => (
                <NavLink key={to} to={to} end={end}
                  className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-brand text-on-brand' : 'text-ink hover:bg-surface-2')}>
                  <I className="size-[1.15rem]" />
                  <span className="flex-1">{label}</span>
                  {!!badge && <span className="num grid min-w-5 place-items-center rounded-full bg-accent-fill px-1.5 text-xs font-bold text-white">{badge}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      {me && (
        <div className="space-y-3 rounded-xl bg-surface-2 p-4">
          {meter(t('إعلانات نشطة', 'Active listings'), me.usage.activeListings, me.limits.activeListings)}
          {meter(t('صفقات نشطة', 'Active deals'), me.usage.activeDeals, me.limits.activeDeals)}
        </div>
      )}
      <div className="flex items-center gap-1 sm:hidden"><LangSwitch /><DisplayMenu /></div>
      <div className="flex flex-col gap-0.5 border-t border-line pt-3">
        <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2"><ExternalLink className="size-[1.15rem]" />{t('الموقع العام', 'Public site')}</Link>
        <button onClick={async () => { await signOut(); nav('/'); }} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2"><LogOut className="size-[1.15rem]" />{t('تسجيل الخروج', 'Sign out')}</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-2 lg:ps-64">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 lg:block">{sidebar}</aside>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-[80] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="absolute inset-y-0 start-0 w-72 max-w-[85vw]" initial={{ x: loc.pathname ? (document.dir === 'rtl' ? 300 : -300) : 0 }} animate={{ x: 0 }} exit={{ x: document.dir === 'rtl' ? 300 : -300 }} transition={{ type: 'spring', damping: 30, stiffness: 320 }}>{sidebar}</motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:px-8">
        <button className="grid size-10 place-items-center rounded-lg hover:bg-surface-2 lg:hidden" onClick={() => setDrawer(true)} aria-label={t('القائمة', 'Menu')}><Menu className="size-6" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{current?.label ?? t('لوحة التحكم', 'Dashboard')}</p>
        </div>
        <Link to="/app/properties/new" className={buttonStyles('primary', 'sm', 'hidden sm:inline-flex')}><Plus className="size-4" />{t('إضافة عقار', 'Add property')}</Link>
        <Link to="/app/alerts" aria-label={alertCount ? t(`التنبيهات: ${alertCount} جديدة`, `Alerts: ${alertCount} new`) : t('التنبيهات', 'Alerts')} className="relative grid size-10 place-items-center rounded-lg hover:bg-surface-2"><Bell className="size-5" />{alertCount > 0 && <span className="num absolute end-1 top-1 grid min-w-4 place-items-center rounded-full bg-accent-fill px-1 text-xs font-bold text-white">{alertCount}</span>}</Link>
        <div className="hidden items-center gap-1 sm:flex"><LangSwitch /><DisplayMenu /></div>
        <Link to="/app/profile" aria-label={t('ملفي', 'Profile')}><Avatar name={user?.name} src={me?.profile.avatarUrl} className="size-10" /></Link>
      </div>

      <main className="px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
      <AssistantWidget />
    </div>
  );
}
