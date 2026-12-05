// بلاغات الاشتباه: المفتوحة أولاً، مع إجراء (أرشفة الإعلان / تجميد الصفقة) أو إغلاق
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Archive, CheckCircle2, Eye, Flag, Snowflake, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { EmptyState, Spinner } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import { useApi } from '@/lib/useApi';
import { api, errText } from '@/lib/api';
import { REPORT_REASONS } from '@/lib/reportReasons';
import { cn } from '@/lib/utils';

type Report = {
  id: string; reason: string; details: string | null; status: 'open' | 'reviewing' | 'resolved' | 'dismissed'; action: string | null; adminNote: string | null; createdAt: string;
  reporter: string; ownerName: string; title: string; propertyId: string; propertyStatus: string; dealId: string | null; dealStatus: string | null; price: number | null; againstOwner: number;
};

const STATUS = {
  open: { ar: 'جديد', en: 'New', cls: 'bg-red-600 text-white' },
  reviewing: { ar: 'قيد المراجعة', en: 'Reviewing', cls: 'bg-amber-400 text-black' },
  resolved: { ar: 'اتُّخذ إجراء', en: 'Resolved', cls: 'bg-emerald-600 text-white' },
  dismissed: { ar: 'مرفوض', en: 'Dismissed', cls: 'bg-surface-2 text-muted' },
};
const DEAL_OPEN = ['negotiating', 'agreed', 'awaiting_signatures', 'awaiting_transfer', 'awaiting_receipt'];

export function Reports({ onChanged }: { onChanged: () => void }) {
  const { t, lang, money, num, ago } = usePrefs();
  const toast = useToast();
  const { data, error, reload } = useApi<{ items: Report[] }>('/admin/reports');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<string | null>(null);

  const decide = async (r: Report, status: string, action = 'none') => {
    setBusy(true);
    try {
      await api(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status, action, note: notes[r.id]?.trim() || undefined } });
      toast(t('تم تحديث البلاغ', 'Report updated'));
      setConfirm(null); reload(); onChanged();
    } catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(false); }
  };

  if (error != null && !data) return <p role="alert" className="rounded-2xl border border-line bg-surface p-6 text-center font-semibold">{errText(error, lang)}</p>;
  if (!data) return <div className="grid place-items-center py-10"><Spinner className="size-8" /></div>;
  if (!data.items.length) return <EmptyState icon={<Flag className="size-6" />} title={t('لا توجد بلاغات', 'No reports')} />;

  return (
    <ul className="space-y-3">
      {data.items.map((r) => {
        const live = r.status === 'open' || r.status === 'reviewing';
        const canFreeze = !!r.dealStatus && DEAL_OPEN.includes(r.dealStatus);
        const reason = REPORT_REASONS[r.reason];
        // الإجراءات المؤثرة تحتاج ضغطة تأكيد
        const risky = (action: string, label: string, icon: React.ReactNode) => (
          <Button size="sm" variant={confirm === r.id + action ? 'dark' : 'outline'} disabled={busy} onClick={() => (confirm === r.id + action ? decide(r, 'resolved', action) : setConfirm(r.id + action))}>
            {icon}{confirm === r.id + action ? t('اضغط للتأكيد', 'Click to confirm') : label}
          </Button>
        );
        return (
          <li key={r.id} className={cn('rounded-3xl border bg-surface p-4 shadow-card sm:p-5', r.status === 'open' ? 'border-red-600/60' : 'border-line')}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', STATUS[r.status].cls)}>{t(STATUS[r.status].ar, STATUS[r.status].en)}</span>
              <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold">{r.dealId ? t('على صفقة', 'About a deal') : t('على إعلان', 'About a listing')}</span>
              {r.againstOwner > 1 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-black"><AlertTriangle className="size-3.5" />{t(`${num(r.againstOwner)} بلاغات على نفس المالك`, `${num(r.againstOwner)} reports on this owner`)}</span>}
              <span className="ms-auto text-xs text-muted">{ago(r.createdAt)}</span>
            </div>
            <p className="mt-3 text-lg font-bold">{reason ? t(reason.ar, reason.en) : r.reason}</p>
            {r.details && <p className="mt-1 whitespace-pre-wrap break-words rounded-2xl bg-surface-2 p-3 text-sm leading-relaxed">{r.details}</p>}
            <p className="mt-2 text-sm text-muted">
              {r.propertyStatus === 'archived' ? <span>{r.title}</span> : <Link to={`/properties/${r.propertyId}`} className="font-semibold text-brand-text underline underline-offset-4">{r.title}</Link>}
              {' · '}{t('المالك', 'Owner')}: {r.ownerName}{' · '}{t('المبلّغ', 'Reporter')}: {r.reporter}
              {r.price != null && <> · <span className="num">{money(r.price)}</span></>}
            </p>
            {r.adminNote && <p className="mt-2 text-sm"><span className="text-muted">{t('ملاحظة المشرف: ', 'Admin note: ')}</span>{r.adminNote}</p>}
            {live && (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3">
                <Input aria-label={t('ملاحظة المشرف', 'Admin note')} placeholder={t('ملاحظة (اختياري)', 'Note (optional)')} maxLength={300} value={notes[r.id] ?? ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  {r.status === 'open' && <Button size="sm" variant="outline" disabled={busy} onClick={() => decide(r, 'reviewing')}><Eye className="size-4" />{t('بدء المراجعة', 'Start review')}</Button>}
                  {canFreeze && risky('freeze_deal', t('تجميد الصفقة', 'Freeze deal'), <Snowflake className="size-4" />)}
                  {r.propertyStatus !== 'archived' && risky('archive_listing', t('إخفاء الإعلان', 'Hide listing'), <Archive className="size-4" />)}
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => decide(r, 'resolved')}><CheckCircle2 className="size-4" />{t('حُلّ', 'Resolved')}</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => decide(r, 'dismissed')}><XCircle className="size-4" />{t('رفض البلاغ', 'Dismiss')}</Button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
