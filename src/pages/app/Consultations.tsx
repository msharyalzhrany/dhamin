// استشاراتي: حالة طلب المستشار، طلبات الجلسات الواردة، والجلسات الجارية والسابقة
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, MessagesSquare, UserPlus } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { RatingLine, SessionStatusChip, type Application, type ConsultSession } from '@/components/consult/shared';
import { Button, LinkButton } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { api, errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';

function AdvisorPanel({ app, available, onChanged }: { app: Application | null; available: boolean; onChanged: () => void }) {
  const { t, lang, date } = usePrefs();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try { await api('/consult/availability', { method: 'PATCH', body: { available: !available } }); onChanged(); }
    catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(false); }
  }
  if (!app) return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
      <p className="min-w-0 text-sm text-muted">{t('مستشار عقاري مرخّص؟ قدّم خدماتك عبر ضامن.', 'A licensed real estate advisor? Offer your services on Dhamin.')}</p>
      <LinkButton size="sm" variant="outline" to="/app/consult/apply"><UserPlus className="size-4" />{t('انضم كمستشار', 'Join as an advisor')}</LinkButton>
    </div>
  );
  if (app.status === 'pending') {
    const late = +new Date(app.reviewDeadline) < Date.now();
    return (
      <div className="rounded-2xl border border-brand/40 bg-brand-soft p-4">
        <p className="flex items-center gap-2 font-semibold"><Clock className="size-5 shrink-0 text-brand-text" />{t('طلبك قيد المراجعة', 'Your application is under review')}</p>
        <p className="mt-1 text-sm text-muted">{late ? t('تأخرت المراجعة عن الموعد المحدد. إذا طال الانتظار تواصل مع الدعم.', 'The review is past its target time. If this continues, contact support.') : t(`تكتمل المراجعة قبل ${date(app.reviewDeadline, { dateStyle: 'medium', timeStyle: 'short' })}.`, `The review finishes before ${date(app.reviewDeadline, { dateStyle: 'medium', timeStyle: 'short' })}.`)}</p>
      </div>
    );
  }
  if (app.status === 'rejected') return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="min-w-0"><p className="font-semibold">{t('لم يُعتمد طلبك', 'Your application was not approved')}</p><p className="mt-1 text-sm text-muted">{app.rejectReason}</p></div>
      <LinkButton size="sm" variant="outline" to="/app/consult/apply">{t('تعديل وإعادة التقديم', 'Edit and reapply')}</LinkButton>
    </div>
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="min-w-0"><p className="flex items-center gap-2 font-semibold"><BadgeCheck className="size-5 shrink-0 text-brand-text" />{t('أنت مستشار معتمد', 'You are an approved advisor')}</p><p className="mt-1 text-sm text-muted">{available ? t('تستقبل طلبات جديدة الآن. أبقِ هذه الصفحة مفتوحة لتظهر متصلاً.', 'You are receiving requests. Keep this page open to appear online.') : t('لا تصلك طلبات جديدة حالياً.', 'You are not receiving new requests.')}</p></div>
      <Button size="sm" variant={available ? 'outline' : 'primary'} loading={busy} onClick={toggle}>{available ? t('إيقاف الاستقبال', 'Pause requests') : t('استقبال الطلبات', 'Receive requests')}</Button>
    </div>
  );
}

function IncomingCard({ s, onChanged }: { s: ConsultSession; onChanged: () => void }) {
  const { t, lang, ago } = usePrefs();
  const toast = useToast();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  async function act(kind: 'accept' | 'decline') {
    setBusy(kind);
    try { await api(`/consult/sessions/${s.id}/${kind}`, { method: 'POST', body: {} }); refresh(); onChanged(); }
    catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(null); }
  }
  return (
    <li className="rounded-2xl border border-brand/40 bg-surface p-4">
      <div className="flex items-center gap-3"><Avatar name={s.other.name} src={s.other.avatarUrl} className="size-11" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{s.other.name}</p><RatingLine avg={s.other.ratingAvg} count={s.other.ratingCount} /></div><span className="shrink-0 text-xs text-muted">{ago(s.createdAt)}</span></div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{s.topic}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" loading={busy === 'accept'} disabled={!!busy} onClick={() => act('accept')}>{t('قبول وبدء الجلسة', 'Accept and start')}</Button>
        <Button size="sm" variant="outline" loading={busy === 'decline'} disabled={!!busy} onClick={() => act('decline')}>{t('اعتذار', 'Decline')}</Button>
      </div>
    </li>
  );
}

export default function Consultations() {
  const { t, lang, ago } = usePrefs();
  const { data, error, loading, reload } = useApi<{ items: ConsultSession[]; advisor: { status: string; available: boolean } | null }>('/consult/sessions', { poll: 5000 });
  const { data: appData, reload: reloadApp } = useApi<{ application: Application | null }>('/consult/application');
  const items = data?.items ?? [];
  const incoming = items.filter((s) => s.role === 'advisor' && s.status === 'requested');
  const others = items.filter((s) => !(s.role === 'advisor' && s.status === 'requested'));
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-semibold md:text-4xl">{t('الاستشارات', 'Consultations')}</h1>
        <LinkButton size="sm" to="/consult"><MessagesSquare className="size-4" />{t('تصفّح المستشارين', 'Browse advisors')}</LinkButton>
      </div>
      {appData && <AdvisorPanel app={appData.application} available={data?.advisor?.available ?? false} onChanged={() => { reload(); reloadApp(); }} />}
      {incoming.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">{t('طلبات واردة', 'Incoming requests')}</h2>
          <ul className="space-y-3">{incoming.map((s) => <IncomingCard key={s.id} s={s} onChanged={reload} />)}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-3 text-xl font-semibold">{t('جلساتي', 'My sessions')}</h2>
        {loading && !data ? <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          : error != null && !data ? <p role="alert" className="rounded-2xl border border-line bg-surface p-6 text-center font-medium">{errText(error, lang)}</p>
          : others.length ? (
            <ul className="space-y-3">
              {others.map((s) => (
                <li key={s.id}>
                  <Link to={`/app/consult/${s.id}`} className={cn('flex items-center gap-3 rounded-2xl border bg-surface p-4 transition-colors hover:bg-surface-2', s.status === 'active' ? 'border-emerald-500' : 'border-line')}>
                    <Avatar name={s.other.name} src={s.other.avatarUrl} className="size-11 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{s.other.name} <span className="text-sm font-normal text-muted">· {s.role === 'client' ? t('مستشارك', 'Your advisor') : t('عميلك', 'Your client')}</span></p>
                      <p className="truncate text-sm text-muted">{s.topic}</p>
                      {s.canReview && <p className="mt-1 text-sm font-semibold text-brand-text">{t('قيّم الجلسة', 'Rate this session')}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1"><SessionStatusChip status={s.status} /><span className="text-xs text-muted">{ago(s.createdAt)}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={<MessagesSquare className="size-6" />} title={t('لا جلسات بعد', 'No sessions yet')} text={t('اختر مستشاراً واطلب جلسة مباشرة معه.', 'Pick an advisor and request a live session.')} />}
      </section>
    </div>
  );
}
