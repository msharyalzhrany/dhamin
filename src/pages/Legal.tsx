// الصفحات القانونية: سياسة الخصوصية وإخلاء المسؤولية. النص يصف ما يفعله الموقع فعلاً، وعدّله مع مستشارك القانوني قبل الإطلاق.
import { Link } from 'react-router-dom';
import { CONTACT } from '@/lib/contact';
import { usePrefs } from '@/providers/prefs';

type Section = { h: [string, string]; p?: [string, string]; list?: [string, string][] };

const PRIVACY: Section[] = [
  { h: ['البيانات التي نجمعها', 'Data we collect'], list: [
    ['بيانات الحساب: الاسم والبريد الإلكتروني ورقم الجوال والعنوان الوطني المختصر والصورة الشخصية.', 'Account data: name, email, phone number, short national address and profile photo.'],
    ['بيانات الإعلانات: تفاصيل العقار وصوره التي تضيفها بنفسك.', 'Listing data: the property details and photos you add.'],
    ['بيانات الاستخدام: الرسائل بين المستخدمين، والصفقات، والعقود، والتواقيع مع عنوان IP وقت التوقيع، والتقييمات، والمفضلة، والمزايدات، وجلسات الاستشارة وتقييماتها، وتذاكر الدعم، ومشاهدات الإعلانات.', 'Activity data: messages between users, deals, contracts, signatures with the IP address at signing, reviews, favorites, bids, support tickets and listing views.'],
  ] },
  { h: ['بيانات المستشارين', 'Advisor data'], p: ['إذا قدّمت طلباً كمستشار نجمع سنوات الخبرة ومنطقة النشاط وعدد الصفقات ورقم رخصة فال وشهادتها وصورة الهوية. لا يطّلع على الشهادة والهوية إلا فريق المراجعة، وتُحفظ خارج الملفات العامة وتُحذف عند حذف الحساب. وبعد الاعتماد يظهر للعامة اسمك الكامل وبياناتك المهنية ورقم الرخصة.', 'If you apply as an advisor we collect your experience, area of activity, deal count, FAL license number and certificate, and an ID image. Only the review team can open the certificate and ID; they are stored outside public files and deleted when the account is deleted. Once approved, your full name, professional details and license number are public.'] },
  { h: ['كيف نستخدمها', 'How we use it'], list: [
    ['تشغيل حسابك وعرض إعلاناتك وإتمام الصفقات والمزادات.', 'To run your account, show your listings and complete deals and auctions.'],
    ['إنشاء العقود وتوثيق تأكيدات الطرفين.', 'To generate contracts and record both parties’ confirmations.'],
    ['الرد على طلبات الدعم وحماية المنصة من إساءة الاستخدام.', 'To answer support requests and protect the platform from misuse.'],
  ] },
  { h: ['ما يراه المستخدمون الآخرون', 'What other users see'], p: ['يظهر للعامة اسمك الأول وتقييمك وحالة توثيقك مع إعلاناتك، ويظهر اسمك الأول مع مزايداتك. ويطّلع الطرف الآخر في الصفقة على البيانات اللازمة لإتمامها، ومنها الاسم في العقد.', 'Your first name, rating and verification status appear publicly with your listings, and your first name appears with your bids. The other party to a deal sees the details needed to complete it, including the name on the contract.'] },
  { h: ['ملفات الارتباط والتخزين', 'Cookies and storage'], p: ['نستخدم ملف ارتباط لإبقائك مسجّلاً للدخول، ونحفظ في متصفحك إعدادات اللغة والمظهر وحجم الخط. لا نستخدم ملفات ارتباط إعلانية.', 'We use a cookie to keep you signed in and store your language, appearance and text-size settings in your browser. We do not use advertising cookies.'] },
  { h: ['المساعد الذكي', 'AI assistant'], p: ['قد تُرسل الرسائل التي تكتبها للمساعد إلى خدمة Google Gemini لتوليد الرد، فلا تكتب فيها بيانات حساسة.', 'Messages you write to the assistant may be sent to Google Gemini to generate a reply, so do not include sensitive information.'] },
  { h: ['حقوقك', 'Your choices'], p: ['تستطيع تعديل بياناتك من ملفك الشخصي. ولطلب الاطلاع على بياناتك أو حذفها تواصل معنا عبر قسم التواصل في أسفل الموقع أو من صفحة الدعم.', 'You can edit your details from your profile. To request a copy or deletion of your data, reach us through the contact section at the bottom of the site or the support page.'] },
];

const DISCLAIMER: Section[] = [
  { h: ['دور المنصة', 'The platform’s role'], p: ['ضامن منصة تجمع الأفراد لعرض العقارات والتواصل وتوثيق خطوات الصفقة. لسنا طرفاً في الصفقة، ولا نملك العقارات المعروضة، ولا ننقل الأموال بين الأطراف.', 'Dhamin connects individuals to list properties, communicate and record deal steps. We are not a party to any deal, do not own the listed properties and do not move money between parties.'] },
  { h: ['العقود', 'Contracts'], p: ['العقود الظاهرة في المنصة حالياً مُحاكاة لأغراض مشروع أكاديمي، وليست سنداً قانونياً ولا ترتّب أثراً نظامياً.', 'Contracts shown on the platform are currently simulated for an academic project. They are not legal instruments and have no legal effect.'] },
  { h: ['الاستثمار', 'Investing'], p: ['الفرص الاستثمارية والمحاكي للعرض فقط، ولا تُباع أسهم حقيقية. والعوائد المذكورة تقديرية وليست وعداً بربح، ولا تُعد نصيحة مالية.', 'Investment opportunities and the simulator are for demonstration only and no real shares are sold. Stated returns are estimates, not a promise of profit, and are not financial advice.'] },
  { h: ['المزادات', 'Auctions'], p: ['لا يُخصم أي مبلغ عند المزايدة. وتمام البيع يعتمد على اتفاق صاحب أعلى مزايدة مع المالك.', 'No money is charged when bidding. Completing a sale depends on the highest bidder reaching agreement with the owner.'] },
  { h: ['الاستشارات', 'Consultations'], p: ['الآراء في جلسات الاستشارة تخص المستشار وحده، وهو المسؤول عنها وعن سريان رخصته. مراجعة فريقنا لمرفقات المستشار لا تعني ضمان نتيجة أي قرار. وسنوات الخبرة وعدد الصفقات يقرّ بها المستشار، والتحقق من الرخصة متاح لدى الهيئة العامة للعقار.', 'Advice in sessions is the advisor’s own, and the advisor is responsible for it and for keeping their license valid. Our review of an advisor’s documents does not guarantee the outcome of any decision. Experience and deal counts are declared by the advisor, and licenses can be checked with the Real Estate General Authority.'] },
  { h: ['الإعلانات والصور', 'Listings and photos'], p: ['يضيف المستخدمون بيانات الإعلانات، وهم المسؤولون عن صحتها. وقد تكون بعض الصور توضيحية. تحقق بنفسك من العقار وملكيته قبل أي اتفاق.', 'Users add listing details and are responsible for their accuracy. Some photos may be illustrative. Verify the property and its ownership yourself before any agreement.'] },
  { h: ['المساعد الذكي', 'AI assistant'], p: ['قد تكون إجابات المساعد غير دقيقة، وهي للإرشاد العام وليست استشارة قانونية أو مالية.', 'The assistant’s answers may be inaccurate. They are general guidance, not legal or financial advice.'] },
];

function LegalPage({ title, sections }: { title: [string, string]; sections: Section[] }) {
  const { t } = usePrefs();
  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-32">
      <h1 className="text-4xl font-semibold md:text-5xl">{t(...title)}</h1>
      <p className="mt-3 text-muted">{t('آخر تحديث: نوفمبر 2026', 'Last updated: November 2026')}</p>
      <div className="mt-10 space-y-9">
        {sections.map((s) => (
          <section key={s.h[1]}>
            <h2 className="text-xl font-semibold md:text-2xl">{t(...s.h)}</h2>
            {s.p && <p className="mt-3 leading-8 text-muted">{t(...s.p)}</p>}
            {s.list && <ul className="mt-3 list-disc space-y-2 ps-5 leading-8 text-muted">{s.list.map((x) => <li key={x[1]}>{t(...x)}</li>)}</ul>}
          </section>
        ))}
      </div>
      <p className="mt-12 border-t border-line pt-6 text-muted">
        {t('للتواصل:', 'Contact:')} <a href={CONTACT.phoneHref} className="num font-medium text-brand-text">{CONTACT.phone}</a> · <Link to="/app/support" className="font-medium text-brand-text hover:underline">{t('الدعم', 'Support')}</Link>
      </p>
    </article>
  );
}

export function Privacy() {
  return <LegalPage title={['سياسة الخصوصية', 'Privacy Policy']} sections={PRIVACY} />;
}

export function Disclaimer() {
  return <LegalPage title={['إخلاء المسؤولية', 'Disclaimer']} sections={DISCLAIMER} />;
}
