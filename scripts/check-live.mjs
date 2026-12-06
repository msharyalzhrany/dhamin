// فحص قراءة فقط للموقع المنشور (بعد تدوير التوكن أو أي نشر):  node scripts/check-live.mjs [https://dhamin.onrender.com]
// لا يكتب شيئاً ولا يحتاج كلمة مرور. /api/health لا يفحص القاعدة، لذلك نفحصها عبر مسارات تقرأ منها فعلاً.
const BASE = (process.argv[2] ?? 'https://dhamin.onrender.com').replace(/\/$/, '');
let fail = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${extra}`}`); if (!cond) fail++; };
const get = async (path, headers = {}) => {
  try { const r = await fetch(BASE + path, { headers }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { status: r.status, text: t, json: j }; }
  catch (e) { return { status: 0, text: String(e.cause?.message ?? e.message), json: null }; }
};

const h = await get('/api/health');
ok('health: الخادم يعمل (لا يفحص القاعدة)', h.status === 200 && h.json?.ok === true, h.status);

const props = await get('/api/properties?pageSize=2');
ok('قراءة العقارات من القاعدة', props.status === 200 && props.json?.items?.length > 0, `${props.status} ${props.json?.error?.code ?? ''}`);
const pid = props.json?.items?.[0]?.id;
const detail = pid ? await get(`/api/properties/${pid}`) : { status: 0 };
ok('تفاصيل عقار (قراءة + ربط جداول)', detail.status === 200 && detail.json?.id === pid, detail.status);

const auc = await get('/api/auctions');
ok('قراءة المزادات', auc.status === 200 && auc.json?.items?.length > 0, `${auc.status} ${auc.json?.error?.code ?? ''}`);
ok('المزادات لا تكشف معرّفات المستخدمين', !/ownerId|leaderId|bidderId/.test(auc.text));
const stats = await get('/api/stats');
ok('الإحصاءات (تعدّ من القاعدة)', stats.status === 200, stats.status);

// دخول بحساب غير موجود: يقرأ جدول المستخدمين، فالمتوقع 401 INVALID_EMAIL_OR_PASSWORD (نتيجة عمل عادي). فشل التوكن يعطي 500.
let login;
try {
  const r = await fetch(BASE + '/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ email: 'no-such-user@check.invalid', password: 'not-a-real-password-1' }) });
  login = { status: r.status, text: await r.text() };
} catch (e) { login = { status: 0, text: String(e.message) }; }
ok('مسار تسجيل الدخول يقرأ القاعدة (متوقع 401 بسبب حساب غير موجود، وليس 500)', login.status === 401 && /INVALID_EMAIL_OR_PASSWORD|Invalid/i.test(login.text), `${login.status} ${login.text.slice(0, 80)}`);

const nf = await get('/no-such-page-xyz', { accept: 'text/html' });
ok('صفحة غير موجودة → 404', nf.status === 404, nf.status);
const rng = await fetch(BASE + '/video/hero-720.mp4', { headers: { range: 'bytes=0-9' } }).then((r) => r.status, () => 0);
ok('فيديو Range → 206', rng === 206, rng);

console.log(fail ? `\n${fail} فحص فشل. لا تلغِ شيئاً ولا تتابع قبل المعالجة.` : '\nكل الفحوصات نجحت.');
process.exit(fail ? 1 : 0);
