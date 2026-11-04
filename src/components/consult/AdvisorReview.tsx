// مراجعة طلبات المستشارين للفريق: المستندات الخاصة، ثلاثة تأكيدات إلزامية، ثم اعتماد أو رفض بسبب
import { useState } from 'react';
import { Check, Clock, ExternalLink, FileText, X } from 'lucide-react';
import { REGA_URL, SPECIALTIES } from '@/components/consult/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { api, errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/utils';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';

type Item = {
  userId: string; name: string; email: string; phone: string | null; status: 'pending' | 'approved' | 'rejected'; yearsExperience: number; dealsCount: number; activityArea: string; specialties: string[]; bio: string;
  licenseNumber: string; licenseExpiry: string; commercialRegister: string | null; licenseDocId: string; idDocId: string; licenseDocExt: string | null; idDocExt: string | null;
  checkIdentity: boolean; checkLicense: boolean; checkDetails: boolean; rejectReason: string | null; submittedAt: string; reviewDeadline: string;
};
type CheckKey = 'checkIdentity' | 'checkLicense' | 'checkDetails';

function Doc({ id, ext, label }: { id: string; ext: string | null; label: string }) {
  const href = `/api/admin/documents/${id}`;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line hover:border-brand">
      {ext && ext !== 'pdf' ? <img src={href} alt={label} className="h-36 w-full bg-surface-2 object-contain" /> : <span className="grid h-36 place-items-center bg-surface-2"><FileText className="size-10 text-muted" /></span>}
      <span className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">{label}<ExternalLink className="size-3.5 shrink-0" /></span>
    </a>
  );
}

function Card({ a, onChanged }: { a: Item; onChanged: () => void }) {
  const { t, lang, num, date } = usePrefs();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try { await fn(); onChanged(); } catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(null); }
  };
  const checks: [CheckKey, string, string][] = [
    ['checkIdentity', 'الهوية واضحة وتطابق اسم صاحب الحساب', 'ID is clear and matches the account name'],
    ['checkLicense', 'تحققت من رخصة فال لدى الهيئة العامة للعقار، وهي سارية وتشمل الاستشارات', 'FAL license checked with REGA: valid and covers consulting'],
    ['checkDetails', 'الخبرة ومنطقة النشاط والنبذة منطقية، ولا مخالفات فيها', 'Experience, area and bio are reasonable and compliant'],
  ];
  const allChecked = a.checkIdentity && a.checkLicense && a.checkDetails;
  const late = a.status === 'pending' && +new Date(a.reviewDeadline) < Date.now();
  const expired = a.licenseExpiry < new Date().toISOString().slice(0, 10);
  const statusLabel = { pending: t('قيد المراجعة', 'Pending'), approved: t('معتمد', 'Approved'), rejected: t('مرفوض', 'Rejected') }[a.status];
  return (
    <article className={cn('rounded-2xl border bg-surface p-4 md:p-5', late ? 'border-red-500' : 'border-line')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="text-lg font-semibold">{a.name}</h3><p className="break-all text-sm text-muted" dir="ltr">{a.email}{a.phone ? ` · ${a.phone}` : ''}</p></div>
        <div className="text-end">
          <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold">{statusLabel}</span>
          {a.status === 'pending' && <p className={cn('mt-1.5 flex items-center justify-end gap-1 text-xs font-medium', late ? 'text-red-600' : 'text-muted')}><Clock className="size-3.5" />{late ? t('تجاوز مهلة 24 ساعة', 'Past the 24-hour limit') : t(`قبل ${date(a.reviewDeadline, { dateStyle: 'short', timeStyle: 'short' })}`, `By ${date(a.reviewDeadline, { dateStyle: 'short', timeStyle: 'short' })}`)}</p>}
        </div>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted">{t('رخصة فال', 'FAL')}: </dt><dd className="num inline" dir="ltr">{a.licenseNumber}</dd></div>
        <div><dt className="inline text-muted">{t('تنتهي', 'Expires')}: </dt><dd className={cn('num inline', expired && 'font-semibold text-red-600')} dir="ltr">{a.licenseExpiry}</dd></div>
        <div><dt className="inline text-muted">{t('الخبرة', 'Experience')}: </dt><dd className="inline"><span className="num">{num(a.yearsExperience)}</span> {t('سنوات', 'years')}</dd></div>
        <div><dt className="inline text-muted">{t('الصفقات', 'Deals')}: </dt><dd className="num inline">{num(a.dealsCount)}</dd></div>
        <div><dt className="inline text-muted">{t('المنطقة', 'Area')}: </dt><dd className="inline">{a.activityArea}</dd></div>
        <div><dt className="inline text-muted">{t('السجل التجاري', 'CR')}: </dt><dd className="num inline" dir="ltr">{a.commercialRegister ?? '—'}</dd></div>
        <div className="sm:col-span-2"><dt className="inline text-muted">{t('التخصصات', 'Specialties')}: </dt><dd className="inline">{a.specialties.map((s) => { const x = SPECIALTIES.find((p) => p[0] === s); return x ? t(x[1], x[2]) : s; }).join('، ')}</dd></div>
      </dl>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{a.bio}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Doc id={a.licenseDocId} ext={a.licenseDocExt} label={t('شهادة رخصة فال', 'FAL certificate')} />
        <Doc id={a.idDocId} ext={a.idDocExt} label={t('صورة الهوية', 'ID image')} />
      </div>
      {a.status === 'pending' && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <a href={REGA_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text underline underline-offset-4">{t('خدمات التحقق في موقع الهيئة العامة للعقار', 'Verification services on the REGA website')}<ExternalLink className="size-3.5" /></a>
          <p className="text-sm text-muted">{t('تعذّر التحقق من الموقع؟ اتصل بالهيئة على 199011، ولا تؤكد الرخصة قبل التحقق.', 'Could not verify online? Call REGA on 199011, and do not confirm the license until verified.')}</p>
          {checks.map(([k, ar, en]) => (
            <label key={k} className="flex items-start gap-3 text-sm font-medium"><input type="checkbox" checked={a[k]} disabled={busy === k} onChange={(e) => run(k, () => api(`/admin/advisors/${a.userId}/checks`, { method: 'PATCH', body: { [k]: e.target.checked } }))} className="mt-0.5 size-4 accent-[var(--brand)]" /><span>{t(ar, en)}</span></label>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!allChecked || expired || !!busy} loading={busy === 'approve'} onClick={() => run('approve', () => api(`/admin/advisors/${a.userId}/approve`, { method: 'POST', body: {} }))}><Check className="size-4" />{t('اعتماد المستشار', 'Approve advisor')}</Button>
            {!allChecked && <span className="text-sm text-muted">{t('أكمل التأكيدات الثلاثة أولاً', 'Complete all three confirmations first')}</span>}
          </div>
        </div>
      )}
      {a.status !== 'rejected' && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <label className="min-w-48 flex-1"><span className="sr-only">{t('سبب الرفض', 'Reason')}</span><Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={a.status === 'approved' ? t('سبب إيقاف الاعتماد', 'Reason for suspension') : t('سبب الرفض، ويظهر لصاحب الطلب', 'Reason, shown to the applicant')} /></label>
          <Button size="sm" variant="outline" disabled={reason.trim().length < 5 || !!busy} loading={busy === 'reject'} onClick={() => run('reject', () => api(`/admin/advisors/${a.userId}/reject`, { method: 'POST', body: { reason: reason.trim() } }))}><X className="size-4" />{a.status === 'approved' ? t('إيقاف الاعتماد', 'Suspend') : t('رفض الطلب', 'Reject')}</Button>
        </div>
      )}
      {a.status === 'rejected' && a.rejectReason && <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{t('السبب', 'Reason')}: {a.rejectReason}</p>}
    </article>
  );
}

export function AdvisorReview() {
  const { t, num } = usePrefs();
  const { data, reload } = useApi<{ items: Item[] }>('/admin/advisors', { poll: 30000 });
  if (!data) return null;
  const pending = data.items.filter((a) => a.status === 'pending').length;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t('طلبات المستشارين', 'Advisor applications')} <span className="num text-base font-normal text-muted">({num(pending)} {t('قيد المراجعة', 'pending')})</span></h2>
      {data.items.length ? data.items.map((a) => <Card key={a.userId} a={a} onChanged={reload} />) : <p className="rounded-2xl border border-line bg-surface p-6 text-center text-muted">{t('لا طلبات بعد', 'No applications yet')}</p>}
    </section>
  );
}
