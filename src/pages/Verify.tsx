// صفحة التحقق العامة /verify/:number?s=… — يفتحها رمز QR المطبوع على العقد
import { useParams, useSearchParams } from 'react-router-dom';
import { Clock, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { motion } from 'motion/react';
import { LinkButton } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useMeta, nameOf } from '@/providers/meta';
import { usePrefs } from '@/providers/prefs';
import { useApi } from '@/lib/useApi';
import { errText } from '@/lib/api';
import { TEMPLATE } from '@/components/deals/contractText';
import { cn } from '@/lib/utils';

type Result = {
  number: string; status: 'pending_signatures' | 'signed' | 'cancelled'; templateType: 'sale' | 'rent' | 'invest'; createdAt: string; signedAt: string | null;
  intact: boolean; sealHash: string; signatures: number; price: number; property: { propertyType: string; district: string }; owner: string; counterparty: string;
};

export default function Verify() {
  const { number = '' } = useParams();
  const [q] = useSearchParams();
  const { t, lang, money, num, date } = usePrefs();
  const meta = useMeta();
  const { data: r, error, loading } = useApi<Result>(`/verify/${encodeURIComponent(number)}?s=${encodeURIComponent(q.get('s') ?? '')}`);

  const verdict = !r ? null
    : !r.intact ? { tone: 'bg-red-600', icon: ShieldX, title: t('بيانات العقد لا تطابق الختم', 'The contract does not match its seal') }
    : r.status === 'cancelled' ? { tone: 'bg-red-600', icon: ShieldAlert, title: t('هذا العقد ملغى', 'This contract was cancelled') }
    : r.status === 'signed' ? { tone: 'bg-emerald-700', icon: ShieldCheck, title: t('عقد صحيح ومختوم', 'Valid, sealed contract') }
    : { tone: 'bg-amber-600', icon: Clock, title: t('العقد لم يكتمل توقيعه', 'Not fully signed yet') };

  const tpl = r ? TEMPLATE[r.templateType] : null;
  const day = (d: string) => date(d, { year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory' });

  return (
    <div className="mx-auto max-w-xl px-4 py-24 md:py-32">
      <h1 className="text-center text-3xl font-bold tracking-tight md:text-4xl">{t('التحقق من العقد', 'Contract verification')}</h1>
      <p className="num mt-2 text-center font-semibold text-muted" dir="ltr">{number}</p>
      {loading && !r && <Skeleton className="mt-8 h-80 rounded-3xl" />}
      {error != null && !r && (
        <div role="alert" className="mt-8 rounded-3xl border border-red-600/60 bg-surface p-8 text-center shadow-card">
          <ShieldX className="mx-auto size-14 text-red-600" />
          <p className="mt-3 text-lg font-bold">{errText(error, lang)}</p>
          <p className="mt-1 text-sm text-muted">{t('تأكد من مسح الرمز المطبوع على العقد نفسه.', 'Make sure you scanned the code printed on the contract itself.')}</p>
        </div>
      )}
      {r && verdict && tpl && (
        <motion.article initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-8 overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
          <div className={cn('flex flex-col items-center gap-2 p-7 text-white', verdict.tone)}>
            <verdict.icon className="size-14" />
            <p className="text-center text-2xl font-bold">{verdict.title}</p>
            <p className="text-sm text-white/90">{r.intact ? t('بصمة الختم تطابق البيانات المحفوظة', 'The seal hash matches the stored data') : t('لا تعتمد على هذه النسخة', 'Do not rely on this copy')}</p>
          </div>
          <dl className="divide-y divide-line px-5">
            {([
              [t('نوع العقد', 'Type'), tpl.title[lang]],
              [t('العقار', 'Property'), `${nameOf(meta.propertyTypes, r.property.propertyType, lang)} · ${nameOf(meta.districts, r.property.district, lang)}`],
              [t('القيمة', 'Amount'), money(r.price)],
              [tpl.a[lang], r.owner],
              [tpl.b[lang], r.counterparty],
              [t('التوقيعات', 'Signatures'), `${num(r.signatures)} / ${num(2)}`],
              [t('تاريخ الإنشاء', 'Issued'), day(r.createdAt)],
              ...(r.signedAt ? [[t('تاريخ الختم', 'Sealed on'), day(r.signedAt)]] : []),
            ] as string[][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-sm text-muted">{k}</dt><dd className="num text-end font-semibold">{v}</dd></div>
            ))}
          </dl>
          <p className="num break-all border-t border-line px-5 py-3 text-center text-xs text-muted" dir="ltr">SHA-256 {r.sealHash}</p>
        </motion.article>
      )}
      <p className="mt-5 text-center text-xs text-muted">{t('مشروع أكاديمي: العقود تجريبية وليست مستندات رسمية معتمدة.', 'Academic project: these contracts are demonstrations, not official documents.')}</p>
      <div className="mt-4 flex justify-center"><LinkButton to="/" variant="outline">{t('الرئيسية', 'Home')}</LinkButton></div>
    </div>
  );
}
