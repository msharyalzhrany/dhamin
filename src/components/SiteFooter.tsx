import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { FaWhatsapp, FaXTwitter } from 'react-icons/fa6';
import { Mail, MapPin } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { CONTACT } from '@/lib/contact';
import { Skyline } from '@/components/RealEstateArt';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';

export function SiteFooter() {
  const { pathname } = useLocation(); // خط المدينة يقص صورة الرئيسية، وفي بقية الصفحات يأخذ مساحته
  const { t } = usePrefs();
  const { user } = useAuth();
  const cols = [
    { h: t('العقارات', 'Properties'), l: [[t('للبيع', 'For sale'), '/properties?listingType=sale'], [t('للإيجار', 'For rent'), '/properties?listingType=rent'], [t('الاستثمار', 'Investing'), '/invest'], [t('المزادات', 'Auctions'), '/auctions'], [t('الاستشارات', 'Consulting'), '/consult']] },
    { h: t('ضامن', 'Dhamin'), l: [[t('كيف تعمل', 'How it works'), '/#how'], [t('الأسئلة الشائعة', 'FAQ'), '/#faq']] },
    { h: t('حسابك', 'Account'), l: user ? [[t('لوحتي', 'Dashboard'), '/app'], [t('عقاراتي', 'My properties'), '/app/properties'], [t('الرسائل', 'Messages'), '/app/messages'], [t('الدعم', 'Support'), '/app/support']] : [[t('دخول', 'Sign in'), '/login'], [t('إنشاء حساب', 'Sign up'), '/signup'], [t('تواصل معنا', 'Contact us'), '/#contact']] },
  ];
  return (
    <footer className={cn('dark relative z-20 bg-deep text-ink', pathname !== '/' && 'mt-[12.75vw]')}>
      <Skyline className="absolute inset-x-0 bottom-[calc(100%-1px)] text-accent/70" />
      <div className="relative mx-auto max-w-7xl px-5 pb-6 pt-12 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="space-y-5">
            <Logo className="h-16 text-white" />
            <p className="max-w-xs text-sm leading-relaxed text-muted">
              {t('منصة عقارية في جدة للأفراد: عقد موثّق، توقيع إلكتروني، وتأكيد للتحويل والاستلام في كل صفقة.', 'A Jeddah real-estate platform for individuals: a sealed contract, e-signature and confirmed transfer & receipt on every deal.')}
            </p>
            <div className="flex gap-3">
              {[
                { label: 'WhatsApp', icon: FaWhatsapp, href: CONTACT.whatsappHref },
                { label: 'X', icon: FaXTwitter, href: CONTACT.x },
                { label: t('البريد الإلكتروني', 'Email'), icon: Mail, href: CONTACT.email && `mailto:${CONTACT.email}` },
              ].map(({ label, icon: I, href }) => (
                <a key={label} href={href || undefined} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" aria-label={label} title={label} className="grid size-10 place-items-center rounded-lg border border-line text-muted transition hover:border-accent hover:text-accent"><I className="size-5" /></a>
              ))}
            </div>
          </div>
          {cols.map((c) => (
            <div key={c.h}>
              <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-accent rtl:tracking-normal">{c.h}</h4>
              <ul className="space-y-3 text-sm">
                {c.l.map(([label, to]) => <li key={to}><Link to={to} className="text-muted transition hover:text-accent">{label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div id="contact" className="mt-12 grid scroll-mt-24 gap-8 border-y border-line py-8 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-center gap-4">
            <a href={CONTACT.whatsappHref} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="text-white transition hover:text-accent"><FaWhatsapp className="size-11" /></a>
            <div><p className="text-sm text-muted">{t('واتساب أو اتصال', 'WhatsApp or call')}</p><a href={CONTACT.phoneHref} className="num text-2xl text-white transition hover:text-accent">{CONTACT.phone}</a></div>
          </div>
          <div className="flex items-center gap-4">
            <MapPin className="size-11 shrink-0 text-white" />
            <div><p className="text-sm text-muted">{t('الموقع', 'Location')}</p><p className="text-2xl text-white">{t(CONTACT.location.ar, CONTACT.location.en)}</p></div>
          </div>
          {CONTACT.email && (
            <div className="flex min-w-0 items-center gap-4">
              <Mail className="size-11 shrink-0 text-white" />
              <div className="min-w-0"><p className="text-sm text-muted">{t('البريد الإلكتروني', 'Email')}</p><a href={`mailto:${CONTACT.email}`} dir="ltr" className="block text-2xl [overflow-wrap:anywhere] text-white transition hover:text-accent">{CONTACT.email}</a></div>
            </div>
          )}
        </div>
        <div className="mt-6 text-sm text-muted">
          {t('حقوق النشر', 'Copyright')} <span className="num">{new Date().getFullYear()}</span> © {t('ضامن. جميع الحقوق محفوظة.', 'Dhamin. All rights reserved.')}{' '}
          <Link to="/terms" className="transition hover:text-accent">{t('شروط الاستخدام', 'Terms of Use')}</Link> | <Link to="/privacy" className="transition hover:text-accent">{t('سياسة الخصوصية', 'Privacy Policy')}</Link> | <Link to="/disclaimer" className="transition hover:text-accent">{t('إخلاء المسؤولية', 'Disclaimer')}</Link>
        </div>
      </div>
    </footer>
  );
}
