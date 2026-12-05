// زر «بلّغ عن اشتباه» على صفقة أو إعلان. البلاغ يصل لوحة الأدمن ولا يعلم به الطرف الآخر.
import { useState } from 'react';
import { Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import { useLoginGuard } from '@/providers/auth';
import { api, errText } from '@/lib/api';
import { REPORT_REASONS } from '@/lib/reportReasons';
import { cn } from '@/lib/utils';

export function ReportButton({ dealId, propertyId, className }: { dealId?: string; propertyId?: string; className?: string }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const guard = useLoginGuard();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ready = !!reason && (reason !== 'other' || details.trim().length >= 3);
  const title = dealId ? t('بلّغ عن صفقة مشبوهة', 'Report a suspicious deal') : t('بلّغ عن إعلان مشبوه', 'Report a suspicious listing');

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await api('/reports', { method: 'POST', body: { dealId, propertyId, reason, details: details.trim() || undefined } });
      toast(t('وصل بلاغك، وسيراجعه فريق ضامن', 'Report received. The Dhamin team will review it'));
      setOpen(false); setReason(''); setDetails('');
    } catch (e) { setErr(errText(e, lang)); } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={() => guard(() => { setErr(null); setOpen(true); })}
        className={cn('inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-red-600/50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-600/10 dark:text-red-300', className)}>
        <Flag className="size-4" />{title}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-muted">{t('البلاغ سرّي. إن طُلب منك تحويل مبلغ وشككت في الأمر فلا تحوّل.', 'Reports are private. If you were asked to send money and have doubts, do not send it.')}</p>
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium">{t('ما سبب الاشتباه؟', 'Why is it suspicious?')}</legend>
            {Object.entries(REPORT_REASONS).map(([k, v]) => (
              <label key={k} className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm font-medium transition', reason === k ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2')}>
                <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="size-4 accent-[var(--brand)]" />
                {t(v.ar, v.en)}
              </label>
            ))}
          </fieldset>
          <Field label={reason === 'other' ? t('التفاصيل', 'Details') : t('التفاصيل (اختياري)', 'Details (optional)')}>
            {(id) => <Textarea id={id} value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} />}
          </Field>
          {err && <p role="alert" className="text-sm font-semibold underline decoration-brand decoration-2 underline-offset-4">{err}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('رجوع', 'Go back')}</Button>
            <Button onClick={submit} disabled={!ready} loading={busy}><Flag className="size-4" />{t('أرسل البلاغ', 'Send report')}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
