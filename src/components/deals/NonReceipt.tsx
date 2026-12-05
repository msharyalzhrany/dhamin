// «لم يصلني المبلغ»: الدافع يختار عذراً جاهزاً مع إيصال ومهلة، والمستلم يتابعها
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Paperclip } from 'lucide-react';
import { uploadFile } from '@/components/dashboard/PhotoUploader';
import { Button } from '@/components/ui/button';
import { Field, Select, Textarea } from '@/components/ui/field';
import { api, errText, serverNow } from '@/lib/api';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import type { DealDetail, ExcuseCode } from './types';

const EXCUSES: Record<ExcuseCode, [string, string]> = {
  bank_delay: ['تأخير من البنك', 'Bank delay'],
  limit: ['تجاوز حد التحويل اليومي', 'Daily transfer limit'],
  wrong_account: ['خطأ في رقم الحساب', 'Wrong account number'],
  other: ['سبب آخر', 'Other reason'],
};

/** يمكن طلب التوضيح أول مرة، أو من جديد بعد انتهاء المهلة */
export const canReport = (d: DealDetail) => !d.nonReceipt || (!!d.nonReceipt.dueAt && Date.parse(d.nonReceipt.dueAt) <= serverNow());

export function NonReceipt({ deal, onDone }: { deal: DealDetail; onDone: () => void }) {
  const { t, lang, date } = usePrefs();
  const toast = useToast();
  const [code, setCode] = useState<ExcuseCode>('bank_delay');
  const [note, setNote] = useState('');
  const [hours, setHours] = useState('24');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const n = deal.nonReceipt!;
  const ticket = <Link to={`/app/support?deal=${deal.id}`} className="inline-block text-sm font-semibold text-brand-text underline underline-offset-4">{t('تصعيد: فتح تذكرة دعم', 'Escalate: open a support ticket')}</Link>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const receiptUrl = file ? await uploadFile(file, () => {}) : undefined;
      await api(`/deals/${deal.id}/excuse`, { method: 'POST', body: { code, note: note.trim() || undefined, receiptUrl, hours: Number(hours) } });
      toast(t('أُرسل التوضيح', 'Explanation sent'));
      onDone();
    } catch (err) { toast(errText(err, lang), 'err'); } finally { setBusy(false); }
  }

  if (n.excusedAt && n.code && n.dueAt) {
    const over = Date.parse(n.dueAt) <= serverNow();
    return (
      <div className="space-y-2 rounded-2xl border border-line bg-surface-2 p-4 text-sm">
        <p className="font-bold">{t('توضيح الدافع: ', 'Payer’s explanation: ')}{t(...EXCUSES[n.code])}</p>
        {n.note && <p className="text-muted">{n.note}</p>}
        {n.receiptUrl && <a href={n.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand-text underline underline-offset-4"><Paperclip className="size-4" />{t('عرض الإيصال', 'View receipt')}</a>}
        <p>{over ? t('انتهت المهلة في ', 'Deadline passed on ') : t('المهلة حتى ', 'Deadline: ')}<span className="num font-semibold">{date(n.dueAt, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', calendar: 'gregory' })}</span></p>
        {ticket}
      </div>
    );
  }

  if (!deal.payerIsMe) return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface-2 p-4 text-sm">
      <p className="font-semibold">{t('طلبت توضيحاً. بانتظار رد الطرف الدافع.', 'You asked for an explanation. Waiting for the payer.')}</p>
      {ticket}
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-surface-2 p-4">
      <p className="font-bold">{t('المستلم يقول إن المبلغ لم يصله. وضّح السبب.', 'The receiver says the money has not arrived. Please explain.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('السبب', 'Reason')}>{(id) => <Select id={id} value={code} onChange={(e) => setCode(e.target.value as ExcuseCode)}>{(Object.keys(EXCUSES) as ExcuseCode[]).map((k) => <option key={k} value={k}>{t(...EXCUSES[k])}</option>)}</Select>}</Field>
        <Field label={t('المهلة المطلوبة', 'Time needed')}>{(id) => <Select id={id} value={hours} onChange={(e) => setHours(e.target.value)}>{['24', '48', '72'].map((h) => <option key={h} value={h}>{t(`${h} ساعة`, `${h} hours`)}</option>)}</Select>}</Field>
      </div>
      <Field label={code === 'other' ? t('اكتب السبب', 'Describe the reason') : t('ملاحظة (اختياري)', 'Note (optional)')}>{(id) => <Textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} required={code === 'other'} minLength={code === 'other' ? 3 : undefined} className="min-h-20" />}</Field>
      <Field label={t('صورة الإيصال (اختياري)', 'Receipt image (optional)')} hint={t('أخفِ رقم حسابك قبل الرفع', 'Hide your account number before uploading')}>{(id) => <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />}</Field>
      <Button type="submit" loading={busy}>{t('إرسال التوضيح', 'Send explanation')}</Button>
      <div>{ticket}</div>
    </form>
  );
}
