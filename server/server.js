import 'dotenv/config';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { auth, trustedOrigins } from './auth.js';
import { ApiError } from './lib/http.js';
import { auctionsRoutes } from './routes/auctions.js';
import { rateLimit } from './lib/rateLimit.js';
import { rearmDemoAuctions } from './lib/demoAuctions.js';
import { meta } from './routes/meta.js';
import { me } from './routes/me.js';
import { propertiesRoutes } from './routes/properties.js';
import { ticketsRoutes } from './routes/tickets.js';
import { uploadsRoutes, UPLOAD_DIR } from './routes/uploads.js';
import { statsRoutes } from './routes/stats.js';
import { usersRoutes } from './routes/users.js';
import { conversationsRoutes } from './routes/conversations.js';
import { dealsRoutes } from './routes/deals.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { assistantRoutes } from './routes/assistant.js';
import { adminRoutes } from './routes/admin.js';
import { consultRoutes } from './routes/consult.js';
import { alertsRoutes } from './routes/alerts.js';
import { reportsRoutes } from './routes/reports.js';
import { verifyRoutes } from './routes/verify.js';
import { callsRoutes } from './routes/calls.js';

const app = new Hono();

app.use('*', logger());

// رؤوس الأمان. نسمح بالصور من نفس الموقع ومن data: و blob: (معاينة الرفع)،
// وبالأنماط المضمّنة (Tailwind/motion تستخدم style="...")
app.use(
  '*',
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      frameSrc: ['https://maps.google.com', 'https://www.google.com'], // خريطة الحي في صفحة العقار
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'self'"],
    },
  }),
);

// حماية CSRF إضافية: الطلبات المغيّرة (POST/PATCH/DELETE) من موقع غريب تُرفض.
// الطلب بدون Origin (أدوات مثل curl) يمر لأنه لا يحمل كوكيز متصفح.
app.use('/api/*', async (c, next) => {
  const origin = c.req.header('origin');
  if (origin && !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    let sameHost = false;
    try {
      sameHost = new URL(origin).host === c.req.header('host');
    } catch {}
    if (!sameHost && !trustedOrigins.includes(origin)) throw new ApiError(403, 'FORBIDDEN_ORIGIN', 'مصدر الطلب غير مسموح');
  }
  await next();
});

// حجم الطلبات: 1MB لكل /api، وإلا 6MB لرفع الصور فقط
const tooLarge = (c) => c.json({ error: { code: 'TOO_LARGE', message: 'حجم الطلب كبير جداً' } }, 413);
const smallBody = bodyLimit({ maxSize: 1024 * 1024, onError: tooLarge });
const uploadBody = bodyLimit({ maxSize: 6 * 1024 * 1024, onError: tooLarge });
app.use('/api/*', (c, next) => (['/api/uploads', '/api/consult/documents'].includes(c.req.path) ? uploadBody(c, next) : smallBody(c, next)));

// ---- تحديد المعدّل ----
app.use('/api/auth/sign-in/*', rateLimit({ name: 'auth-in', max: 20 }));
app.use('/api/auth/sign-up/*', rateLimit({ name: 'auth-up', max: 20 }));
app.use('/api/assistant', rateLimit({ name: 'assistant', max: 20 }));

// ---- تسجيل الدخول (Better Auth) — كل مساراته تحت /api/auth/* ----
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw));

// ---- واجهات ضامن ----
app.get('/api/health', (c) => c.json({ ok: true, time: new Date().toISOString() }));
app.route('/api/meta', meta);
app.route('/api/stats', statsRoutes);
app.route('/api/me', me);
app.route('/api/users', usersRoutes);
app.route('/api/properties', propertiesRoutes);
app.route('/api/auctions', auctionsRoutes);
app.route('/api/uploads', uploadsRoutes);
app.route('/api/conversations', conversationsRoutes);
app.route('/api/deals', dealsRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/tickets', ticketsRoutes);
app.route('/api/assistant', assistantRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/consult', consultRoutes);
app.route('/api/alerts', alertsRoutes);
app.route('/api/reports', reportsRoutes);
app.use('/api/verify/*', rateLimit({ name: 'verify', max: 30 }));
app.route('/api/verify', verifyRoutes);
app.route('/api/calls', callsRoutes);

// ---- الصور المرفوعة (/uploads/<uuid>.<ext>) — أسماؤها uuid فلا تتغير، فنخزّنها في المتصفح سنة ----
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
app.get('/uploads/:file', async (c) => {
  const m = /^([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(c.req.param('file'));
  if (!m) return c.notFound();
  try {
    const buf = await readFile(join(UPLOAD_DIR, m[0]));
    return c.body(buf, 200, {
      'Content-Type': MIME[m[2]],
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
  } catch {
    return c.notFound();
  }
});

// ---- الفيديو: يدعم Range (206) ليبدأ التشغيل ويعيد الحلقة بلا تحميل الملف كاملاً (serveStatic لا يدعمه) ----
app.get('/video/:file', (c, next) => {
  const f = c.req.param('file');
  const path = join(resolve('./public/video'), f);
  if (!/^[\w-]+\.mp4$/.test(f) || !existsSync(path)) return next();
  const size = statSync(path).size;
  const h = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') ?? '');
  if (!m || (!m[1] && !m[2])) return c.body(Readable.toWeb(createReadStream(path)), 200, { ...h, 'Content-Length': String(size) });
  let start = m[1] ? Number(m[1]) : size - Number(m[2]);
  let end = m[1] && m[2] ? Number(m[2]) : size - 1;
  end = Math.min(end, size - 1);
  start = Math.max(start, 0);
  if (start > end) return c.body(null, 416, { 'Content-Range': `bytes */${size}` });
  return c.body(Readable.toWeb(createReadStream(path, { start, end })), 206, { ...h, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) });
});

// ---- الصفحات: public ثم dist (نسخة الإنتاج من Vite إن وُجدت) ----
const DIST = resolve('./dist');
// تخزين الملفات الثابتة في المتصفح: ملفات /assets أسماؤها بصمة (hash) فلا تتغير، وبقية الوسائط يوماً
app.use('/*', async (c, next) => {
  await next();
  const p = c.req.path;
  if (c.res.status !== 200 || c.res.headers.has('Cache-Control')) return;
  if (p.startsWith('/assets/')) c.header('Cache-Control', 'public, max-age=31536000, immutable');
  else if (/^\/(video|img|brand|fonts)\//.test(p)) c.header('Cache-Control', 'public, max-age=86400');
});
app.use('/*', serveStatic({ root: './public' }));
app.use('/*', async (c, next) => (existsSync(DIST) ? serveStatic({ root: './dist' })(c, next) : next()));

// مسارات الصفحات المعروفة (تطابق src/App.tsx — عند إضافة صفحة جديدة أضفها هنا وإلا رجعت بحالة 404)
const PAGE_ROUTES = new RegExp(
  '^/(' + [
    '', 'properties', 'properties/[^/]+', 'invest', 'auctions', 'auctions/[^/]+', 'consult', 'brand', 'verify/[^/]+',
    'privacy', 'terms', 'disclaimer', 'login', 'signup',
    'app', 'app/(properties|properties/new|properties/[^/]+/edit|messages|messages/[^/]+|deals|deals/[^/]+|favorites|alerts|profile|auctions|consult|consult/apply|consult/[^/]+|support|admin)',
  ].join('|') + ')$',
);

// SPA: أي رابط صفحة (ليس api ولا uploads) يرجع index.html ليتولى React التوجيه
app.get('*', async (c, next) => {
  const p = c.req.path;
  if (p.startsWith('/api/') || p.startsWith('/uploads/')) return next();
  if (!(c.req.header('accept') ?? '').includes('text/html')) return next();
  const index = join(DIST, 'index.html');
  if (!existsSync(index)) return next();
  // الصفحة غير المعروفة تعرض صفحة 404 الخاصة بالتطبيق لكن بحالة HTTP 404 (لمحركات البحث والأدوات)
  return c.html(await readFile(index, 'utf8'), PAGE_ROUTES.test(p.replace(/\/+$/, '') || '/') ? 200 : 404, { 'Cache-Control': 'no-cache' });
});

// ---- الأخطاء ----
app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: { code: 'NOT_FOUND', message: 'المسار غير موجود' } }, 404);
  return c.text('الصفحة غير موجودة (404)', 404);
});

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json({ error: { code: err.code, message: err.message } }, err.status);
  console.error(err);
  return c.json({ error: { code: 'SERVER_ERROR', message: 'حدث خطأ غير متوقع' } }, 500);
});

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => {
  console.log(`\n✅ ضامن يعمل على:  http://localhost:${port}\n`);
});

// السيرفر لا يُعاد تشغيله لأيام، فنراجع مزادات العرض دورياً
const rearm = () => rearmDemoAuctions().catch((e) => console.error('demo auctions', e));
rearm();
setInterval(rearm, 10 * 60_000).unref();
