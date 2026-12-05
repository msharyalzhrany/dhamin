// خريطة الصفحات (الراوتر). لإضافة صفحة جديدة: أنشئ ملفها في pages/ ثم أضف سطر <Route> هنا.
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/components/AppLayout';
import { ScrollToTop, SiteLayout } from '@/components/layouts';
import { Spinner } from '@/components/ui/misc';

const Home = lazy(() => import('@/pages/Home'));
const Properties = lazy(() => import('@/pages/Properties'));
const PropertyDetail = lazy(() => import('@/pages/PropertyDetail'));
const Invest = lazy(() => import('@/pages/Invest'));
const Auctions = lazy(() => import('@/pages/Auctions'));
const Consult = lazy(() => import('@/pages/Consult'));
const AuctionDetail = lazy(() => import('@/pages/AuctionDetail'));
const Brand = lazy(() => import('@/pages/Brand'));
const Privacy = lazy(() => import('@/pages/Legal').then((m) => ({ default: m.Privacy })));
const Disclaimer = lazy(() => import('@/pages/Legal').then((m) => ({ default: m.Disclaimer })));
const Terms = lazy(() => import('@/pages/Legal').then((m) => ({ default: m.Terms })));
const NotFound = lazy(() => import('@/pages/NotFound'));
const Login = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.Login })));
const Signup = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.Signup })));

const Dashboard = lazy(() => import('@/pages/app/Dashboard'));
const MyProperties = lazy(() => import('@/pages/app/MyProperties'));
const PropertyForm = lazy(() => import('@/pages/app/PropertyForm'));
const Messages = lazy(() => import('@/pages/app/Messages'));
const Deals = lazy(() => import('@/pages/app/Deals'));
const DealRoom = lazy(() => import('@/pages/app/DealRoom'));
const Favorites = lazy(() => import('@/pages/app/Favorites'));
const Alerts = lazy(() => import('@/pages/app/Alerts'));
const Verify = lazy(() => import('@/pages/Verify'));
const Profile = lazy(() => import('@/pages/app/Profile'));
const Admin = lazy(() => import('@/pages/app/Admin'));
const MyAuctions = lazy(() => import('@/pages/app/MyAuctions'));
const Support = lazy(() => import('@/pages/app/Support'));
const Consultations = lazy(() => import('@/pages/app/Consultations'));
const AdvisorApply = lazy(() => import('@/pages/app/AdvisorApply'));
const ConsultRoom = lazy(() => import('@/pages/app/ConsultRoom'));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner className="size-8" /></div>}>
        <Routes>
          {/* صفحات عامة — متاحة بدون تسجيل دخول */}
          <Route element={<SiteLayout />}>
            <Route index element={<Home />} />
            <Route path="properties" element={<Properties />} />
            <Route path="properties/:id" element={<PropertyDetail />} />
            <Route path="invest" element={<Invest />} />
            <Route path="auctions" element={<Auctions />} />
            <Route path="auctions/:id" element={<AuctionDetail />} />
            <Route path="consult" element={<Consult />} />
            <Route path="brand" element={<Brand />} />
            <Route path="verify/:number" element={<Verify />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="disclaimer" element={<Disclaimer />} />
          </Route>
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />

          {/* لوحة المستخدم — تتطلب تسجيل دخول (وإلا تحويل لصفحة الدخول ثم العودة) */}
          <Route path="app" element={<RequireAuth />}>
            <Route index element={<Dashboard />} />
            <Route path="properties" element={<MyProperties />} />
            <Route path="properties/new" element={<PropertyForm />} />
            <Route path="properties/:id/edit" element={<PropertyForm />} />
            <Route path="messages" element={<Messages />} />
            <Route path="messages/:id" element={<Messages />} />
            <Route path="deals" element={<Deals />} />
            <Route path="deals/:id" element={<DealRoom />} />
            <Route path="favorites" element={<Favorites />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="profile" element={<Profile />} />
            <Route path="auctions" element={<MyAuctions />} />
            <Route path="consult" element={<Consultations />} />
            <Route path="consult/apply" element={<AdvisorApply />} />
            <Route path="consult/:id" element={<ConsultRoom />} />
            <Route path="support" element={<Support />} />
            <Route path="admin" element={<Admin />} />
          </Route>

          <Route path="*" element={<SiteLayout />}><Route path="*" element={<NotFound />} /></Route>
        </Routes>
      </Suspense>
    </>
  );
}
