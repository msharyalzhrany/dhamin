// الاستشارات: دليل المستشارين المعتمدين، وطلب جلسة مباشرة مع أحدهم
import { useState } from 'react';
import { BadgeCheck, MessagesSquare, Search, Star, UserPlus } from 'lucide-react';
import { AdvisorCard, RequestModal, type Advisor } from '@/components/consult/shared';
import { Reveal } from '@/components/Reveal';
import { LinkButton } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { errText } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';

export default function Consult() {
  const { t, lang } = usePrefs();
  const { user } = useAuth();
  const { data, error, loading } = useApi<{ items: Advisor[] }>('/consult/advisors', { poll: 30000 });
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Advisor | null>(null);
  const needle = q.trim().toLowerCase();
  const items = (data?.items ?? []).filter((a) => !needle || (a.name + a.activityArea).toLowerCase().includes(needle));
  const feats = [
    { i: BadgeCheck, ar: 'رخصة وهوية يراجعها فريقنا قبل الاعتماد', en: 'License and ID reviewed by our team before approval' },
    { i: MessagesSquare, ar: 'محادثة مباشرة، وعلامة خضراء عند حضور الطرفين', en: 'Live chat, with a green mark when both are present' },
    { i: Star, ar: 'تقييم متبادل بعد انتهاء كل جلسة', en: 'Both sides rate each other after every session' },
  ];
  return (
    <div>
      <section className="dark relative overflow-hidden pb-14 pt-32 text-ink md:pb-20 md:pt-40">
        <img src="/img/bg-jeddah.jpg" alt="" className="kenburns absolute inset-0 size-full object-cover" />
        <div className="page-fade absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <p className="eyebrow-line text-lg font-semibold text-brand-text md:text-xl [&::after]:hidden">{t('الاستشارات العقارية', 'Real estate advice')}</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">{t('متردد في قرارك؟ اسأل مستشاراً مرخّصاً', 'Unsure about a decision? Ask a licensed advisor')}</h1>
            <ul className="mt-6 space-y-2.5">
              {feats.map(({ i: I, ar, en }) => <li key={en} className="flex items-center gap-2.5 font-medium"><I className="size-5 shrink-0 text-brand-text" />{t(ar, en)}</li>)}
            </ul>
            <div className="mt-8"><LinkButton size="lg" variant="outline" to={user ? '/app/consult/apply' : '/signup?role=advisor'}><UserPlus className="size-4" />{t('انضم كمستشار', 'Join as an advisor')}</LinkButton></div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <label className="relative mb-8 block max-w-md">
          <span className="sr-only">{t('ابحث عن مستشار', 'Search advisors')}</span>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ابحث بالاسم أو منطقة النشاط', 'Search by name or area')} className="h-12 w-full rounded-full border border-line bg-surface ps-10 pe-4 outline-none focus:border-brand focus:ring-4 focus:ring-brand/20" />
        </label>
        {loading && !data ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96 rounded-2xl" />)}</div>
        ) : error != null && !data ? (
          <p role="alert" className="rounded-2xl border border-line bg-surface p-8 text-center font-medium">{errText(error, lang)}</p>
        ) : items.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">{items.map((a, i) => <Reveal key={a.id} delay={Math.min(i, 5) * 0.05}><AdvisorCard a={a} onRequest={setPicked} /></Reveal>)}</div>
        ) : (
          <EmptyState icon={<MessagesSquare className="size-6" />} title={needle ? t('لا نتائج', 'No results') : t('لا يوجد مستشارون معتمدون بعد', 'No approved advisors yet')} text={needle ? undefined : t('نراجع طلبات الانضمام حالياً. إذا كنت مستشاراً مرخّصاً فقدّم طلبك.', 'We are reviewing applications. If you are a licensed advisor, apply now.')} />
        )}
        <p className="mt-8 text-sm text-muted">{t('الآراء في الجلسات تخص المستشار وحده، ولا تُعد ضماناً من ضامن. سنوات الخبرة وعدد الصفقات يقرّ بها المستشار.', 'Advice in sessions is the advisor’s own and is not a guarantee from Dhamin. Experience and deal counts are declared by the advisor.')}</p>
      </section>
      <RequestModal advisor={picked} onClose={() => setPicked(null)} />
    </div>
  );
}
