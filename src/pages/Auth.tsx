// تسجيل الدخول وإنشاء الحساب — تصميم منقسم (صورة حقيقية + نموذج) مأخوذ من sign-in-page
// بعد النجاح نرجع المستخدم للصفحة التي كان فيها (?next=...)
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Lock, Mail, ShieldCheck, Eye, EyeOff, User } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { LangSwitch, DisplayMenu } from '@/components/PrefsMenu';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/utils';

function safeNext(n: string | null) {
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/app';
}

function authError(code: string, message: string, t: (a: string, e: string) => string) {
  const map: Record<string, [string, string]> = {
    INVALID_EMAIL_OR_PASSWORD: ['البريد أو كلمة المرور غير صحيحة', 'Incorrect email or password'],
    USER_ALREADY_EXISTS: ['هذا البريد مسجّل مسبقاً، جرّب تسجيل الدخول', 'This email is already registered — try signing in'],
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ['هذا البريد مسجّل مسبقاً', 'This email is already registered'],
    PASSWORD_TOO_SHORT: ['كلمة المرور قصيرة (8 أحرف على الأقل)', 'Password is too short (min 8)'],
    INVALID_EMAIL: ['البريد الإلكتروني غير صحيح', 'Invalid email address'],
  };
  const m = map[code];
  return m ? t(m[0], m[1]) : message || t('حدث خطأ، حاول مرة أخرى', 'Something went wrong, please try again');
}

function Shell({ mode, children }: { mode: 'login' | 'signup'; children: React.ReactNode }) {
  const { t, num } = usePrefs();
  const [sp] = useSearchParams();
  const reduce = useReducedMotion();
  const { data: stats } = useApi<{ activeListings: number; completedDeals: number; members: number }>('/stats');
  const qs = sp.get('next') ? `?next=${encodeURIComponent(safeNext(sp.get('next')))}` : '';
  const tabs = [['login', t('تسجيل الدخول', 'Sign in'), `/login${qs}`], ['signup', t('حساب جديد', 'New account'), `/signup${qs}`]] as const;
  return (
    <div className="relative grid min-h-svh bg-deep lg:grid-cols-[1fr_auto]">
      <video className="fixed inset-0 size-full object-cover" autoPlay={!reduce} loop muted playsInline poster="/img/hero-poster-jeddah.jpg" aria-hidden="true"><source src="/video/hero-4k.mp4" type="video/mp4" media="(min-width: 2000px)" /><source src="/video/hero-720.mp4" type="video/mp4" media="(max-width: 767px)" /><source src="/video/hero-1080.mp4" type="video/mp4" /></video>

      {/* رسالة الهوية فوق الفيديو */}
      <div className="relative hidden flex-col justify-end p-10 text-white lg:flex xl:p-14">
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent ltr:[mask-image:linear-gradient(to_left,transparent,#000_35%)] rtl:[mask-image:linear-gradient(to_right,transparent,#000_35%)]" />
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="relative">
          <h2 className="max-w-xl text-4xl font-semibold leading-tight [text-shadow:0_2px_20px_rgb(0_0_0/.5)] xl:text-5xl">{mode === 'login' ? t('أهلاً بعودتك، صفقاتك بانتظارك', 'Welcome back, your deals are waiting') : t('ابدأ صفقتك الأولى بضمان', 'Start your first protected deal')}</h2>
          <ul className="mt-5 space-y-2 font-medium [text-shadow:0_1px_10px_rgb(0_0_0/.6)]">
            {[t('عقد موثّق بختم وتوقيع إلكتروني', 'Sealed contract with e-signature'), t('تأكيد التحويل والاستلام من الطرفين', 'Transfer & receipt confirmed by both sides'), t('تقييمات حقيقية بعد كل صفقة', 'Real reviews after every deal')].map((x) => <li key={x} className="flex items-center gap-2"><ShieldCheck className="size-5 shrink-0 text-accent" />{x}</li>)}
          </ul>
          {stats && (
            <dl className="mt-8 flex gap-10">
              {[[stats.activeListings, t('عقار نشط', 'Active listings')], [stats.members, t('عضو', 'Members')], [stats.completedDeals, t('صفقة مكتملة', 'Completed deals')]].map(([n, l]) => <div key={String(l)}><dd className="num text-4xl font-bold text-accent">{num(Number(n))}</dd><dt className="mt-1 text-sm font-medium">{l}</dt></div>)}
            </dl>
          )}
        </motion.div>
      </div>

      {/* البطاقة */}
      <div className="relative flex min-h-svh w-full flex-col justify-center p-4 sm:p-8 lg:w-[34rem]">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="mx-auto w-full max-w-md rounded-3xl border border-white/50 bg-white/25 p-6 text-deep shadow-2xl backdrop-blur-xl sm:p-9 [&_input]:bg-white/55 [&_p]:text-deep">
          <div className="mb-6 flex items-center justify-between">
            <Link to="/" aria-label={t('ضامن — الرئيسية', 'Dhamin — Home')}><Logo /></Link>
            <div className="flex items-center gap-1"><LangSwitch /><DisplayMenu /></div>
          </div>
          <div className="mb-6 flex gap-1 rounded-xl bg-white/30 p-1" role="tablist">
            {tabs.map(([id, label, to]) => (
              <Link key={id} to={to} role="tab" aria-selected={mode === id} className={cn('flex-1 rounded-lg py-2.5 text-center text-sm font-semibold transition-colors', mode === id ? 'bg-brand text-on-brand' : 'text-deep hover:bg-white/50')}>{label}</Link>
            ))}
          </div>
          {children}
        </motion.div>
      </div>
    </div>
  );
}

// حقل بأيقونة في بدايته. الحشو متساوٍ من الجهتين لأن الحقل LTR داخل صفحة RTL، فلا تغطي الأيقونة أو زر العين النص
function IconInput({ icon: I, children }: { icon: typeof Mail; children: React.ReactNode }) {
  return <div className="relative [&_input]:px-14"><I aria-hidden className="pointer-events-none absolute start-4 top-1/2 z-10 size-[1.1rem] -translate-y-1/2 text-muted" />{children}</div>;
}

function PasswordInput({ id, value, onChange, autoComplete }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const { t } = usePrefs();
  const [show, setShow] = useState(false);
  return (
    <IconInput icon={Lock}>
      <Input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required minLength={8} autoComplete={autoComplete} dir="ltr" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')} className="absolute end-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted hover:bg-surface-2">
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </IconInput>
  );
}

export function Login() {
  const { t } = usePrefs();
  const { user, signIn } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const next = safeNext(sp.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={next} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const id = email.trim(); // اسم مستخدم (مثل حساب الأدمن) يُحوَّل إلى بريده الداخلي
    const r = await signIn(id.includes('@') ? id : `${id}@dhamin.test`, password);
    setBusy(false);
    if (!r.ok) return setErr(authError(r.code, r.message, t));
    nav(next, { replace: true });
  }
  return (
    <Shell mode="login">
      <h1 className="text-2xl font-semibold">{t('تسجيل الدخول', 'Sign in')}</h1>
      <p className="mt-2 text-sm text-muted">{t('أدخل بياناتك لمتابعة صفقاتك.', 'Enter your details to continue your deals.')}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label={t('البريد الإلكتروني أو اسم المستخدم', 'Email or username')}>{(id) => <IconInput icon={Mail}><Input id={id} type="text" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr" placeholder="name@example.com" /></IconInput>}</Field>
        <Field label={t('كلمة المرور', 'Password')}>{(id) => <PasswordInput id={id} value={password} onChange={setPassword} autoComplete="current-password" />}</Field>
        {err && <p role="alert" className="rounded-xl border border-brand/50 bg-brand-soft px-4 py-3 text-sm font-medium">{err}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t('دخول', 'Sign in')}</Button>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { t } = usePrefs();
  const { user, signUp } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const next = safeNext(sp.get('next'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [role, setRole] = useState<'member' | 'advisor'>(sp.get('role') === 'advisor' ? 'advisor' : 'member');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={role === 'advisor' ? '/app/consult/apply' : next} replace />;


  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().split(/\s+/).length < 2) return setErr(t('اكتب اسمك الكامل (الاسم الأول واسم العائلة) ليظهر صحيحاً في العقد', 'Enter your full name (first and last) — it appears on contracts'));
    setBusy(true); setErr(null);
    const r = await signUp(name.trim(), email.trim(), password);
    setBusy(false);
    if (!r.ok) return setErr(authError(r.code, r.message, t));
    nav(role === 'advisor' ? '/app/consult/apply' : next === '/app' ? '/app/profile' : next, { replace: true });
  }
  return (
    <Shell mode="signup">
      <h1 className="text-2xl font-semibold">{t('إنشاء حساب', 'Create account')}</h1>
      <p className="mt-2 text-sm text-muted">{t('دقيقة واحدة وتبدأ صفقتك.', 'One minute and your deal begins.')}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('نوع الحساب', 'Account type')}</legend>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/30 p-1">
            {([['member', t('عميل', 'Member')], ['advisor', t('مستشار عقاري', 'Real estate advisor')]] as const).map(([id, label]) => (
              <label key={id} className={cn('cursor-pointer rounded-lg py-2.5 text-center text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-brand', role === id ? 'bg-brand text-on-brand' : 'text-deep hover:bg-white/50')}>
                <input type="radio" name="role" className="sr-only" checked={role === id} onChange={() => setRole(id)} />{label}
              </label>
            ))}
          </div>
          {role === 'advisor' && <p className="mt-2 text-sm text-muted">{t('بعد إنشاء الحساب ترفق رخصة فال وصورة الهوية، ويراجع فريقنا طلبك خلال 24 ساعة.', 'After signing up you attach your FAL license and ID, and our team reviews it within 24 hours.')}</p>}
        </fieldset>
        <Field label={t('الاسم الكامل', 'Full name')}>{(id) => <IconInput icon={User}><Input id={id} value={name} onChange={(e) => setName(e.target.value)} required minLength={3} maxLength={60} autoComplete="name" /></IconInput>}</Field>
        <Field label={t('البريد الإلكتروني', 'Email')}>{(id) => <IconInput icon={Mail}><Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" dir="ltr" placeholder="name@example.com" /></IconInput>}</Field>
        <Field label={t('كلمة المرور', 'Password')} hint={t('8 أحرف على الأقل', 'At least 8 characters')}>{(id) => <PasswordInput id={id} value={password} onChange={setPassword} autoComplete="new-password" />}</Field>
        <label className="flex items-start gap-3 text-sm text-muted"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required className="mt-1 size-4 accent-[var(--brand)]" /><span>{t('أوافق على ', 'I agree to the ')}<Link to="/terms" target="_blank" className="font-medium text-brand-text underline">{t('شروط الاستخدام', 'terms of use')}</Link>{t(' و', ' and ')}<Link to="/privacy" target="_blank" className="font-medium text-brand-text underline">{t('سياسة الخصوصية', 'privacy policy')}</Link>.</span></label>
        {err && <p role="alert" className="rounded-xl border border-brand/50 bg-brand-soft px-4 py-3 text-sm font-medium">{err}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!agree}>{t('إنشاء الحساب', 'Create account')}</Button>
      </form>
    </Shell>
  );
}
