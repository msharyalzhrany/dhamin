// طلب الانضمام كمستشار: البيانات المهنية، رخصة فال، صورة الهوية، ثم مراجعة الفريق خلال 24 ساعة
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, ExternalLink, FileUp, ShieldCheck } from 'lucide-react';
import { REGA_URL, SPECIALTIES, type Application } from '@/components/consult/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Chip, Spinner } from '@/components/ui/misc';
import { api, errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { riyadhDay } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';

const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function DocUpload({ kind, label, hint, value, onChange }: { kind: 'license' | 'id'; label: string; hint: string; value: string; onChange: (id: string) => void }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  async function pick(file?: File) {
    if (!file) return;
    if (!OK_TYPES.includes(file.type)) return toast(t('المسموح صور JPG أو PNG أو WebP أو ملف PDF', 'Allowed: JPG, PNG, WebP or PDF'), 'err');
    if (file.size > 5 * 1024 * 1024) return toast(t('حجم الملف أكبر من 5 ميجا', 'File is larger than 5MB'), 'err');
    const fd = new FormData();
    fd.append('kind', kind);
    fd.append('file', file);
    setBusy(true);
    try {
      const r = await api<{ id: string }>('/consult/documents', { method: 'POST', body: fd });
      onChange(r.id); setName(file.name);
    } catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(false); }
  }
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface-2/50 p-4">
      <p className="font-semibold">{label}</p>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      <label className="mt-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold focus-within:ring-4 focus-within:ring-brand/20">
        {busy ? <Spinner className="size-4" /> : <FileUp className="size-4" />}{value ? t('استبدال الملف', 'Replace file') : t('اختر ملفاً', 'Choose file')}
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {value && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700"><CheckCircle2 className="size-4 shrink-0" /><span className="truncate">{name}</span></p>}
    </div>
  );
}

export default function AdvisorApply() {
  const { t, lang } = usePrefs();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const { data, loading } = useApi<{ application: Application | null }>('/consult/application');
  const [f, setF] = useState({ yearsExperience: '', dealsCount: '', activityArea: '', bio: '', licenseNumber: '', licenseExpiry: '', commercialRegister: '' });
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [licenseDocId, setLicenseDocId] = useState('');
  const [idDocId, setIdDocId] = useState('');
  const [pledge, setPledge] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (loading || !data) return <div className="grid place-items-center py-20"><Spinner className="size-8" /></div>;
  if (data.application && data.application.status !== 'rejected') return <Navigate to="/app/consult" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!specialties.length) return setErr(t('اختر تخصصاً واحداً على الأقل', 'Choose at least one specialty'));
    if (!licenseDocId || !idDocId) return setErr(t('أرفق رخصة فال وصورة الهوية', 'Attach your FAL license and ID'));
    setBusy(true); setErr(null);
    try {
      await api('/consult/application', { method: 'POST', body: { ...f, specialties, licenseDocId, idDocId, pledge } });
      await refresh();
      nav('/app/consult', { replace: true });
    } catch (x) { setErr(errText(x, lang)); setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold md:text-4xl">{t('انضم كمستشار عقاري', 'Join as a real estate advisor')}</h1>
      <p className="mt-2 text-muted">{t('يراجع فريقنا طلبك خلال 24 ساعة من إرساله.', 'Our team reviews your application within 24 hours of submission.')}</p>
      {data.application?.rejectReason && <p role="alert" className="mt-5 rounded-xl border border-brand/50 bg-brand-soft px-4 py-3 text-sm font-medium">{t('سبب رفض الطلب السابق', 'Previous rejection reason')}: {data.application.rejectReason}</p>}

      <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-brand-text" />{t('الرخصة المطلوبة: رخصة فال للاستشارات العقارية', 'Required: FAL license for real estate consulting')}</p>
        <p className="mt-2 text-sm leading-7 text-muted">{t('تصدرها الهيئة العامة للعقار، ولا يجوز تقديم الاستشارات العقارية بدونها. السجل التجاري من وزارة التجارة مطلوب للمنشآت فقط، ولا يغني عن الرخصة.', 'Issued by the Real Estate General Authority, and required to offer real estate advice. A commercial registration from the Ministry of Commerce applies to establishments only and does not replace the license.')}</p>
        <a href={REGA_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text underline underline-offset-4">{t('موقع الهيئة العامة للعقار', 'Real Estate General Authority website')}<ExternalLink className="size-3.5" /></a>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-5 rounded-2xl border border-line bg-surface p-5 md:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('سنوات الخبرة', 'Years of experience')}>{(id) => <Input id={id} type="number" inputMode="numeric" min={0} max={60} value={f.yearsExperience} onChange={set('yearsExperience')} required dir="ltr" />}</Field>
          <Field label={t('عدد الصفقات', 'Number of deals')}>{(id) => <Input id={id} type="number" inputMode="numeric" min={0} max={100000} value={f.dealsCount} onChange={set('dealsCount')} required dir="ltr" />}</Field>
        </div>
        <Field label={t('منطقة النشاط', 'Area of activity')} hint={t('مثال: شمال جدة وأبحر', 'Example: North Jeddah and Obhur')}>{(id) => <Input id={id} value={f.activityArea} onChange={set('activityArea')} required minLength={2} maxLength={120} />}</Field>
        <div>
          <p className="mb-2 text-sm font-semibold">{t('التخصصات', 'Specialties')}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('التخصصات', 'Specialties')}>
            {SPECIALTIES.map(([id, ar, en]) => <Chip key={id} active={specialties.includes(id)} onClick={() => setSpecialties((x) => (x.includes(id) ? x.filter((v) => v !== id) : [...x, id]))}>{t(ar, en)}</Chip>)}
          </div>
        </div>
        <Field label={t('نبذة عنك', 'About you')} hint={t('تظهر للعملاء في الدليل. 30 حرفاً على الأقل.', 'Shown to clients in the directory. At least 30 characters.')}>{(id) => <Textarea id={id} value={f.bio} onChange={set('bio')} required minLength={30} maxLength={500} rows={4} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('رقم رخصة فال', 'FAL license number')} hint={t('يظهر للعملاء في الدليل ليتحققوا منه.', 'Shown in the directory so clients can check it.')}>{(id) => <Input id={id} inputMode="numeric" pattern="\d{5,15}" value={f.licenseNumber} onChange={set('licenseNumber')} required dir="ltr" />}</Field>
          <Field label={t('تاريخ انتهاء الرخصة', 'License expiry date')}>{(id) => <Input id={id} type="date" min={riyadhDay(1)} value={f.licenseExpiry} onChange={set('licenseExpiry')} required dir="ltr" />}</Field>
        </div>
        <Field label={t('رقم السجل التجاري', 'Commercial registration number')} hint={t('للمنشآت فقط، 10 أرقام.', 'Establishments only, 10 digits.')}>{(id) => <Input id={id} inputMode="numeric" pattern="\d{10}" value={f.commercialRegister} onChange={set('commercialRegister')} dir="ltr" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <DocUpload kind="license" label={t('شهادة رخصة فال', 'FAL license certificate')} hint={t('صورة واضحة أو PDF، حتى 5 ميجا.', 'A clear image or PDF, up to 5MB.')} value={licenseDocId} onChange={setLicenseDocId} />
          <DocUpload kind="id" label={t('صورة الهوية', 'ID image')} hint={t('لا يراها إلا فريق المراجعة، ولا تظهر في ملفك.', 'Seen only by the review team, never on your profile.')} value={idDocId} onChange={setIdDocId} />
        </div>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={pledge} onChange={(e) => setPledge(e.target.checked)} required className="mt-1 size-4 accent-[var(--brand)]" /><span>{t('أقر بأن بياناتي ومرفقاتي صحيحة، وأن رخصتي سارية، وأوافق على مراجعتها من فريق ضامن.', 'I confirm my details and attachments are correct, my license is valid, and I agree to their review by the Dhamin team.')}</span></label>
        {err && <p role="alert" className="rounded-xl border border-brand/50 bg-brand-soft px-4 py-3 text-sm font-medium">{err}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!pledge}>{t('إرسال الطلب للمراجعة', 'Submit for review')}</Button>
      </form>
    </div>
  );
}
