// عناصر الاستشارات المشتركة: الأنواع، التخصصات، حالة الجلسة، النجوم، وبطاقة المستشار ونافذة طلب الجلسة
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Briefcase, FlaskConical, Handshake, MapPin, Star } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/misc';
import { api, errText } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';

export type Advisor = {
  id: string; name: string; avatarUrl: string | null; bio: string; yearsExperience: number; dealsCount: number; activityArea: string; specialties: string[];
  licenseNumber: string | null; licenseExpiry: string | null; commercialRegister: string | null; isDemo: boolean; available: boolean; online: boolean; sessionsCount: number; ratingAvg: number; ratingCount: number;
};
export type SessionStatus = 'requested' | 'active' | 'ended' | 'declined' | 'cancelled';
export type ConsultSession = {
  id: string; role: 'client' | 'advisor'; status: SessionStatus; topic: string; createdAt: string; acceptedAt: string | null; endedAt: string | null; canReview: boolean;
  other: { id: string; name: string; avatarUrl: string | null; ratingAvg: number; ratingCount: number };
};
export type Application = {
  status: 'pending' | 'approved' | 'rejected'; rejectReason: string | null; reviewDeadline: string; submittedAt: string;
  yearsExperience: number; dealsCount: number; activityArea: string; specialties: string[]; bio: string; licenseNumber: string; licenseExpiry: string; commercialRegister: string | null; available: boolean;
};

export const SPECIALTIES: [string, string, string][] = [
  ['residential', 'سكني', 'Residential'], ['commercial', 'تجاري', 'Commercial'], ['investment', 'استثماري', 'Investment'], ['land', 'أراضٍ', 'Land'], ['rental', 'إيجارات', 'Rentals'],
];
export const REGA_URL = 'https://rega.gov.sa/';

export function SessionStatusChip({ status }: { status: SessionStatus }) {
  const { t } = usePrefs();
  const map: Record<SessionStatus, [string, string, string]> = {
    requested: ['بانتظار رد المستشار', 'Awaiting advisor', 'bg-brand-soft text-brand-text'],
    active: ['جلسة جارية', 'Live session', 'bg-emerald-100 text-emerald-800'],
    ended: ['انتهت', 'Ended', 'bg-surface-2 text-muted'],
    declined: ['اعتذر المستشار', 'Declined', 'bg-surface-2 text-muted'],
    cancelled: ['ملغاة', 'Cancelled', 'bg-surface-2 text-muted'],
  };
  const [ar, en, cls] = map[status];
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold', cls)}>{t(ar, en)}</span>;
}

export function RatingLine({ avg, count, className }: { avg: number; count: number; className?: string }) {
  const { t, num } = usePrefs();
  if (!count) return <span className={cn('text-sm text-muted', className)}>{t('لا تقييمات بعد', 'No reviews yet')}</span>;
  return <span className={cn('inline-flex items-center gap-1 text-sm', className)}><Star className="size-4 fill-accent text-accent" /><span className="num">{num(avg)}</span><span className="text-muted">({num(count)})</span></span>;
}

export function StarsInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t, num } = usePrefs();
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={t('التقييم', 'Rating')}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={t(`${num(n)} من 5`, `${num(n)} of 5`)} onClick={() => onChange(n)} className="grid size-11 place-items-center rounded-lg hover:bg-surface-2">
          <Star className={cn('size-7', n <= value ? 'fill-accent text-accent' : 'text-muted')} />
        </button>
      ))}
    </div>
  );
}

export function RequestModal({ advisor, onClose }: { advisor: Advisor | null; onClose: () => void }) {
  const { t, lang } = usePrefs();
  const nav = useNavigate();
  const [topic, setTopic] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!advisor) return;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ id: string }>('/consult/sessions', { method: 'POST', body: { advisorId: advisor.id, topic: topic.trim() } });
      nav(`/app/consult/${r.id}`);
    } catch (x) { setErr(errText(x, lang)); } finally { setBusy(false); }
  }
  return (
    <Modal open={!!advisor} onClose={onClose} title={t(`طلب استشارة من ${advisor?.name ?? ''}`, `Request a session with ${advisor?.name ?? ''}`)}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('ما الذي تريد الاستشارة فيه؟', 'What would you like advice on?')} hint={t('مثال: متردد بين شراء فيلا في الشاطئ أو شقة في أبحر الشمالية.', 'Example: deciding between a villa in Al Shati and an apartment in Obhur North.')}>
          {(id) => <Textarea id={id} value={topic} onChange={(e) => setTopic(e.target.value)} required minLength={10} maxLength={500} rows={4} />}
        </Field>
        {err && <p role="alert" className="rounded-xl border border-brand/50 bg-brand-soft px-4 py-3 text-sm font-medium">{err}</p>}
        {advisor?.isDemo && <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm font-medium">{t('هذا حساب تجريبي للعرض، ولن يرد عليك مستشار حقيقي منه.', 'This is a demo account. No real advisor will reply from it.')}</p>}
        <p className="text-sm text-muted">{t('عند قبول المستشار تبدأ محادثة مباشرة بينكما. لا تدفع أي مبلغ خارج اتفاق واضح، ولا تشارك بيانات حساسة.', 'When the advisor accepts, a live chat starts. Do not pay anything without a clear agreement or share sensitive data.')}</p>
        <Button type="submit" className="w-full" loading={busy} disabled={topic.trim().length < 10}>{t('إرسال الطلب', 'Send request')}</Button>
      </form>
    </Modal>
  );
}

export function AdvisorCard({ a, onRequest }: { a: Advisor; onRequest: (a: Advisor) => void }) {
  const { t, num } = usePrefs();
  const { user } = useAuth();
  const nav = useNavigate();
  const mine = user?.id === a.id;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <Avatar name={a.name} src={a.avatarUrl} className="size-16 text-xl" />
          {a.online && <span className="absolute bottom-0 end-0 size-4 rounded-full bg-emerald-500 ring-2 ring-surface" title={t('متصل الآن', 'Online now')} />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold">{a.name}</h3>
          {a.isDemo
            ? <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-muted"><FlaskConical className="size-4 shrink-0" />{t('حساب تجريبي', 'Demo account')}</p>
            : <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-brand-text"><BadgeCheck className="size-4 shrink-0" />{t('مستشار موثّق', 'Verified advisor')}</p>}
          <RatingLine avg={a.ratingAvg} count={a.ratingCount} className="mt-1" />
        </div>
      </div>
      <p className="mt-4 line-clamp-3 text-sm leading-7 text-muted">{a.bio}</p>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex items-center gap-2"><Briefcase className="size-4 shrink-0 text-muted" /><dt className="sr-only">{t('الخبرة', 'Experience')}</dt><dd><span className="num">{num(a.yearsExperience)}</span> {t('سنوات خبرة', 'years of experience')}</dd></div>
        <div className="flex items-center gap-2"><Handshake className="size-4 shrink-0 text-muted" /><dt className="sr-only">{t('الصفقات', 'Deals')}</dt><dd><span className="num">{num(a.dealsCount)}</span> {a.isDemo ? t('صفقة (بيانات عرض)', 'deals (sample data)') : t('صفقة حسب إقرار المستشار', 'deals, self-declared')}</dd></div>
        <div className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-muted" /><dt className="sr-only">{t('منطقة النشاط', 'Area')}</dt><dd className="min-w-0 truncate">{a.activityArea}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {a.specialties.map((s) => { const x = SPECIALTIES.find((p) => p[0] === s); return x ? <span key={s} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium">{t(x[1], x[2])}</span> : null; })}
      </div>
      {a.licenseNumber && <p className="mt-3 text-sm text-muted">{t('رخصة فال', 'FAL license')}: <span className="num" dir="ltr">{a.licenseNumber}</span></p>}
      <div className="mt-auto pt-4">
        <Button className="w-full" disabled={mine || !a.available} onClick={() => (user ? onRequest(a) : nav('/login?next=/consult'))}>
          {mine ? t('هذا ملفك', 'This is you') : a.available ? t('اطلب استشارة', 'Request a session') : t('غير متاح حالياً', 'Unavailable')}
        </Button>
      </div>
    </article>
  );
}
