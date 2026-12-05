// الاستشارات العقارية: طلب الانضمام كمستشار، دليل المستشارين، الجلسات الحية والتقييم
// الجلسة تتحدث بالاستعلام كل ثانيتين عبر /sync، وكل استعلام يسجّل وجود صاحبه في المحادثة
import { Hono } from 'hono';
import { z } from 'zod';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { and, asc, avg, count, desc, eq, gte, inArray, lt, or } from 'drizzle-orm';
import { db, user, advisors, advisorDocuments, consultSessions, consultMessages, consultReviews } from '../db/index.js';
import { ApiError, parse, readJson, requireAuth } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { firstName, profilesFor } from '../lib/userStats.js';
import { sniff } from './uploads.js';

export const consultRoutes = new Hono();

export const PRIVATE_DIR = resolve(process.env.PRIVATE_UPLOAD_DIR ?? './data/private-docs');
const MAX_BYTES = 5 * 1024 * 1024;
const REVIEW_HOURS = 24;
const ONLINE_MS = 7000;           // الطرف "موجود" إذا وصل استعلامه خلال آخر 7 ثوانٍ
const ADVISOR_ONLINE_MS = 60000;  // المستشار "متصل" في الدليل إذا فتح صفحة استشاراته خلال آخر دقيقة
const REQUEST_TTL_MS = 24 * 3600 * 1000;
export const SPECIALTIES = ['residential', 'commercial', 'investment', 'land', 'rental'];

const today = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10); // تاريخ اليوم بتوقيت الرياض
const round1 = (n) => (n == null ? 0 : Math.round(Number(n) * 10) / 10);

// تقييمات الجلسات لقائمة مستخدمين → Map(userId → {ratingAvg, ratingCount})
async function consultRatings(ids) {
  const map = new Map(ids.map((i) => [i, { ratingAvg: 0, ratingCount: 0 }]));
  if (!ids.length) return map;
  const rows = await db.select({ id: consultReviews.revieweeId, a: avg(consultReviews.rating), n: count() }).from(consultReviews).where(inArray(consultReviews.revieweeId, ids)).groupBy(consultReviews.revieweeId);
  for (const r of rows) map.set(r.id, { ratingAvg: round1(r.a), ratingCount: r.n });
  return map;
}

// طلب لم يرد عليه المستشار خلال 24 ساعة يُلغى تلقائياً
const expireRequests = () => db.update(consultSessions).set({ status: 'cancelled', endedAt: new Date() }).where(and(eq(consultSessions.status, 'requested'), lt(consultSessions.createdAt, new Date(Date.now() - REQUEST_TTL_MS))));

// يحذف مستندات المستخدم من القرص (عند حذف الحساب أو استبدال المرفقات)
export async function removeDocFiles(rows) {
  await Promise.all(rows.map((d) => unlink(join(PRIVATE_DIR, d.file)).catch(() => {})));
}

function publicAdvisor(a, u, prof, rating, sessionsCount) {
  return {
    id: a.userId, name: u.name, avatarUrl: prof?.avatarUrl || null, bio: a.bio, isDemo: a.isDemo,
    yearsExperience: a.yearsExperience, dealsCount: a.dealsCount, activityArea: a.activityArea, specialties: a.specialties,
    licenseNumber: a.isDemo ? null : a.licenseNumber, licenseExpiry: a.isDemo ? null : a.licenseExpiry, commercialRegister: a.commercialRegister,
    available: a.available, online: !a.isDemo && a.available && !!a.lastSeenAt && Date.now() - +a.lastSeenAt < ADVISOR_ONLINE_MS,
    sessionsCount, ...rating,
  };
}

async function listPublicAdvisors(conds) {
  const rows = await db.select({ a: advisors, u: { name: user.name } }).from(advisors).innerJoin(user, eq(user.id, advisors.userId)).where(and(eq(advisors.status, 'approved'), gte(advisors.licenseExpiry, today()), ...conds));
  const ids = rows.map((r) => r.a.userId);
  const [profs, ratings, sess] = await Promise.all([
    profilesFor(ids), consultRatings(ids),
    ids.length ? db.select({ id: consultSessions.advisorId, n: count() }).from(consultSessions).where(and(inArray(consultSessions.advisorId, ids), eq(consultSessions.status, 'ended'))).groupBy(consultSessions.advisorId) : [],
  ]);
  const sessMap = new Map(sess.map((s) => [s.id, s.n]));
  return rows.map((r) => publicAdvisor(r.a, r.u, profs.get(r.a.userId), ratings.get(r.a.userId), sessMap.get(r.a.userId) ?? 0));
}

// ---- الدليل العام ----
consultRoutes.get('/advisors', async (c) => {
  const items = await listPublicAdvisors([]);
  // المستشارون الحقيقيون دائماً قبل حسابات العرض
  items.sort((x, y) => Number(x.isDemo) - Number(y.isDemo) || Number(y.online) - Number(x.online) || Number(y.available) - Number(x.available) || y.ratingAvg - x.ratingAvg || y.yearsExperience - x.yearsExperience);
  return c.json({ items });
});

consultRoutes.get('/advisors/:id', async (c) => {
  const id = c.req.param('id');
  const [item] = await listPublicAdvisors([eq(advisors.userId, id)]);
  if (!item) throw new ApiError(404, 'NOT_FOUND', 'المستشار غير موجود');
  const reviews = await db.select({ rating: consultReviews.rating, comment: consultReviews.comment, createdAt: consultReviews.createdAt, name: user.name }).from(consultReviews).innerJoin(user, eq(user.id, consultReviews.reviewerId)).where(eq(consultReviews.revieweeId, id)).orderBy(desc(consultReviews.createdAt)).limit(20);
  return c.json({ ...item, reviews: reviews.map((r) => ({ rating: r.rating, comment: r.comment, createdAt: r.createdAt, reviewerFirstName: firstName(r.name) })) });
});

// ---- ما بعد هذا السطر يتطلب تسجيل الدخول ----
consultRoutes.use('*', requireAuth);

// ---- طلب الانضمام كمستشار ----
const reviewDeadline = (a) => new Date(+a.submittedAt + REVIEW_HOURS * 3600 * 1000);
const applicationView = (a) => a && { ...a, reviewDeadline: reviewDeadline(a), licenseDocId: undefined, idDocId: undefined, reviewedBy: undefined, lastSeenAt: undefined };

consultRoutes.get('/application', async (c) => {
  const [a] = await db.select().from(advisors).where(eq(advisors.userId, c.get('user').id));
  return c.json({ application: applicationView(a) ?? null });
});

consultRoutes.post('/documents', rateLimit({ name: 'advisor-doc', max: 20, key: (c) => c.get('user').id }), async (c) => {
  let body;
  try { body = await c.req.parseBody(); } catch { throw new ApiError(400, 'BAD_FILE', 'أرسل الملف كـ multipart/form-data'); }
  const { file, kind } = body;
  if (!['license', 'id'].includes(kind)) throw new ApiError(400, 'VALIDATION', 'نوع المستند غير صحيح');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') throw new ApiError(400, 'BAD_FILE', 'لم يتم إرفاق ملف');
  if (file.size > MAX_BYTES) throw new ApiError(413, 'TOO_LARGE', 'حجم الملف أكبر من 5 ميجابايت');
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(buf, true);
  if (!ext) throw new ApiError(400, 'BAD_FILE', 'المسموح صور JPG أو PNG أو WebP أو ملف PDF');
  await mkdir(PRIVATE_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(join(PRIVATE_DIR, name), buf);
  const [d] = await db.insert(advisorDocuments).values({ userId: c.get('user').id, kind, file: name }).returning();
  return c.json({ id: d.id, ext }, 201);
});

const applySchema = z.object({
  yearsExperience: z.coerce.number().int().min(0).max(60),
  dealsCount: z.coerce.number().int().min(0).max(100000),
  activityArea: z.string().trim().min(2, 'اكتب منطقة النشاط').max(120),
  specialties: z.array(z.enum(SPECIALTIES)).min(1, 'اختر تخصصاً واحداً على الأقل').max(SPECIALTIES.length),
  bio: z.string().trim().min(30, 'اكتب نبذة من 30 حرفاً على الأقل').max(500),
  licenseNumber: z.string().trim().regex(/^\d{5,15}$/, 'رقم رخصة فال أرقام فقط'),
  licenseExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ انتهاء الرخصة غير صحيح'),
  commercialRegister: z.string().trim().regex(/^\d{10}$/, 'السجل التجاري 10 أرقام').optional().or(z.literal('')),
  licenseDocId: z.string().min(1, 'أرفق رخصة فال'),
  idDocId: z.string().min(1, 'أرفق صورة الهوية'),
  pledge: z.literal(true, { message: 'يجب الإقرار بصحة البيانات' }),
});

consultRoutes.post('/application', async (c) => {
  const u = c.get('user');
  const b = parse(applySchema, await readJson(c));
  if (b.licenseExpiry <= today()) throw new ApiError(400, 'LICENSE_EXPIRED', 'رخصة فال منتهية، جدّدها ثم أعد التقديم');
  const [cur] = await db.select().from(advisors).where(eq(advisors.userId, u.id));
  if (cur && cur.status !== 'rejected') throw new ApiError(409, 'ALREADY_APPLIED', cur.status === 'approved' ? 'حسابك معتمد كمستشار' : 'طلبك قيد المراجعة');

  const docs = await db.select().from(advisorDocuments).where(eq(advisorDocuments.userId, u.id));
  const owns = (docId, kind) => docs.some((d) => d.id === docId && d.kind === kind);
  if (!owns(b.licenseDocId, 'license') || !owns(b.idDocId, 'id')) throw new ApiError(400, 'BAD_FILE', 'المرفقات غير صحيحة، ارفعها من جديد');

  const values = {
    status: 'pending', yearsExperience: b.yearsExperience, dealsCount: b.dealsCount, activityArea: b.activityArea, specialties: b.specialties, bio: b.bio,
    licenseNumber: b.licenseNumber, licenseExpiry: b.licenseExpiry, commercialRegister: b.commercialRegister || null, licenseDocId: b.licenseDocId, idDocId: b.idDocId,
    checkIdentity: false, checkLicense: false, checkDetails: false, rejectReason: null, reviewedBy: null, reviewedAt: null, submittedAt: new Date(),
  };
  await db.insert(advisors).values({ userId: u.id, ...values }).onConflictDoUpdate({ target: advisors.userId, set: values });

  // نحذف المرفقات القديمة التي لم تعد مرتبطة بالطلب
  const stale = docs.filter((d) => d.id !== b.licenseDocId && d.id !== b.idDocId);
  if (stale.length) {
    await db.delete(advisorDocuments).where(inArray(advisorDocuments.id, stale.map((d) => d.id)));
    await removeDocFiles(stale);
  }
  const [a] = await db.select().from(advisors).where(eq(advisors.userId, u.id));
  return c.json({ application: applicationView(a) }, 201);
});

consultRoutes.patch('/availability', async (c) => {
  const { available } = parse(z.object({ available: z.boolean() }), await readJson(c));
  const r = await db.update(advisors).set({ available }).where(and(eq(advisors.userId, c.get('user').id), eq(advisors.status, 'approved'))).returning({ id: advisors.userId });
  if (!r.length) throw new ApiError(403, 'NOT_ADVISOR', 'هذا الخيار للمستشارين المعتمدين');
  return c.json({ available });
});

// ---- الجلسات ----
async function sessionViews(rows, meId) {
  const otherIds = [...new Set(rows.map((s) => (s.clientId === meId ? s.advisorId : s.clientId)))];
  const [users, profs, ratings, mine] = await Promise.all([
    otherIds.length ? db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, otherIds)) : [],
    profilesFor(otherIds), consultRatings(otherIds),
    rows.length ? db.select({ sid: consultReviews.sessionId }).from(consultReviews).where(and(eq(consultReviews.reviewerId, meId), inArray(consultReviews.sessionId, rows.map((s) => s.id)))) : [],
  ]);
  const names = new Map(users.map((x) => [x.id, x.name]));
  const reviewed = new Set(mine.map((r) => r.sid));
  return rows.map((s) => {
    const role = s.clientId === meId ? 'client' : 'advisor';
    const otherId = role === 'client' ? s.advisorId : s.clientId;
    return {
      id: s.id, role, status: s.status, topic: s.topic, createdAt: s.createdAt, acceptedAt: s.acceptedAt, endedAt: s.endedAt,
      // العميل يرى اسم المستشار كاملاً لأنه ممارس مرخّص، والمستشار يرى الاسم الأول للعميل
      other: { id: otherId, name: role === 'client' ? names.get(otherId) : firstName(names.get(otherId)), avatarUrl: profs.get(otherId)?.avatarUrl || null, ...ratings.get(otherId) },
      canReview: s.status === 'ended' && !!s.acceptedAt && !reviewed.has(s.id),
    };
  });
}

consultRoutes.get('/sessions', async (c) => {
  const u = c.get('user');
  await expireRequests();
  await db.update(advisors).set({ lastSeenAt: new Date() }).where(and(eq(advisors.userId, u.id), eq(advisors.status, 'approved')));
  const rows = await db.select().from(consultSessions).where(or(eq(consultSessions.clientId, u.id), eq(consultSessions.advisorId, u.id))).orderBy(desc(consultSessions.createdAt)).limit(100);
  const [a] = await db.select({ status: advisors.status, available: advisors.available }).from(advisors).where(eq(advisors.userId, u.id));
  return c.json({ items: await sessionViews(rows, u.id), advisor: a ?? null });
});

consultRoutes.post('/sessions', rateLimit({ name: 'consult-start', max: 20, key: (c) => c.get('user').id }), async (c) => {
  const u = c.get('user');
  const { advisorId, topic } = parse(z.object({ advisorId: z.string().min(1), topic: z.string().trim().min(10, 'اشرح طلبك في 10 أحرف على الأقل').max(500) }), await readJson(c));
  if (advisorId === u.id) throw new ApiError(400, 'SELF', 'لا يمكنك طلب استشارة من نفسك');
  await expireRequests();
  const [a] = await db.select().from(advisors).where(and(eq(advisors.userId, advisorId), eq(advisors.status, 'approved'), gte(advisors.licenseExpiry, today())));
  if (!a) throw new ApiError(404, 'NOT_FOUND', 'المستشار غير موجود');
  if (!a.available) throw new ApiError(409, 'UNAVAILABLE', 'المستشار غير متاح حالياً');

  const open = await db.select({ id: consultSessions.id, advisorId: consultSessions.advisorId, status: consultSessions.status }).from(consultSessions).where(and(eq(consultSessions.clientId, u.id), inArray(consultSessions.status, ['requested', 'active'])));
  const existing = open.find((s) => s.advisorId === advisorId);
  if (existing) return c.json({ id: existing.id }, 200);
  if (open.filter((s) => s.status === 'requested').length >= 3) throw new ApiError(429, 'TOO_MANY', 'لديك 3 طلبات بانتظار الرد، انتظر الرد أو ألغِ أحدها');

  const [s] = await db.insert(consultSessions).values({ clientId: u.id, advisorId, topic }).returning();
  return c.json({ id: s.id }, 201);
});

async function mySession(id, userId) {
  const [s] = await db.select().from(consultSessions).where(eq(consultSessions.id, id));
  if (!s) throw new ApiError(404, 'NOT_FOUND', 'الجلسة غير موجودة');
  if (s.clientId !== userId && s.advisorId !== userId) throw new ApiError(403, 'FORBIDDEN', 'هذه الجلسة ليست لك');
  return s;
}

const sysMessage = (sessionId, senderId, body) => db.insert(consultMessages).values({ sessionId, senderId, body, kind: 'system' });

// تغيير الحالة بشرط الحالة الحالية، حتى لا يتعارض ضغط الطرفين في نفس اللحظة
async function transition(id, from, set) {
  const r = await db.update(consultSessions).set(set).where(and(eq(consultSessions.id, id), eq(consultSessions.status, from))).returning({ id: consultSessions.id });
  if (!r.length) throw new ApiError(409, 'BAD_STATE', 'تغيّرت حالة الجلسة، حدّث الصفحة');
}

consultRoutes.post('/sessions/:id/accept', async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  if (s.advisorId !== u.id) throw new ApiError(403, 'FORBIDDEN', 'القبول للمستشار فقط');
  await transition(s.id, 'requested', { status: 'active', acceptedAt: new Date(), advisorSeenAt: new Date() });
  await sysMessage(s.id, u.id, 'بدأت الجلسة');
  return c.json({ ok: true });
});

consultRoutes.post('/sessions/:id/decline', async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  if (s.advisorId !== u.id) throw new ApiError(403, 'FORBIDDEN', 'الاعتذار للمستشار فقط');
  await transition(s.id, 'requested', { status: 'declined', endedAt: new Date(), endedBy: u.id });
  return c.json({ ok: true });
});

consultRoutes.post('/sessions/:id/cancel', async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  if (s.clientId !== u.id) throw new ApiError(403, 'FORBIDDEN', 'الإلغاء لصاحب الطلب فقط');
  await transition(s.id, 'requested', { status: 'cancelled', endedAt: new Date(), endedBy: u.id });
  return c.json({ ok: true });
});

consultRoutes.post('/sessions/:id/end', async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  await transition(s.id, 'active', { status: 'ended', endedAt: new Date(), endedBy: u.id });
  await sysMessage(s.id, u.id, 'انتهت الجلسة');
  return c.json({ ok: true });
});

// الاستعلام الحي: يسجّل وجودي ويرجع الرسائل الجديدة وحالة الطرفين
consultRoutes.get('/sessions/:id/sync', async (c) => {
  const u = c.get('user');
  await expireRequests();
  let s = await mySession(c.req.param('id'), u.id);
  const role = s.clientId === u.id ? 'client' : 'advisor';
  const now = new Date();
  if (s.status === 'active') {
    const set = role === 'client' ? { clientSeenAt: now } : { advisorSeenAt: now };
    await db.update(consultSessions).set(set).where(eq(consultSessions.id, s.id));
    s = { ...s, ...set };
  }
  const otherSeen = role === 'client' ? s.advisorSeenAt : s.clientSeenAt;
  const otherOnline = s.status === 'active' && !!otherSeen && +now - +otherSeen < ONLINE_MS;

  const afterRaw = c.req.query('after');
  const after = afterRaw && !Number.isNaN(Date.parse(afterRaw)) ? new Date(afterRaw) : null;
  const items = await db.select().from(consultMessages).where(and(eq(consultMessages.sessionId, s.id), after ? gte(consultMessages.createdAt, after) : undefined)).orderBy(asc(consultMessages.createdAt), asc(consultMessages.id));

  const [view] = await sessionViews([s], u.id);
  const [otherReview] = await db.select({ id: consultReviews.id }).from(consultReviews).where(and(eq(consultReviews.sessionId, s.id), eq(consultReviews.revieweeId, u.id)));
  return c.json({
    ...view, meId: u.id, otherOnline, bothOnline: s.status === 'active' && otherOnline, otherReviewed: !!otherReview,
    items: items.map((m) => ({ id: m.id, senderId: m.senderId, body: m.body, kind: m.kind, createdAt: m.createdAt })),
  });
});

consultRoutes.post('/sessions/:id/messages', rateLimit({ name: 'consult-msg', max: 120, key: (c) => c.get('user').id }), async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  if (s.status !== 'active') throw new ApiError(409, 'BAD_STATE', 'الجلسة غير نشطة');
  const { body } = parse(z.object({ body: z.string().trim().min(1, 'الرسالة فارغة').max(1000, 'الرسالة طويلة (الحد 1000 حرف)') }), await readJson(c));
  const [m] = await db.insert(consultMessages).values({ sessionId: s.id, senderId: u.id, body }).returning();
  return c.json({ id: m.id, senderId: m.senderId, body: m.body, kind: m.kind, createdAt: m.createdAt }, 201);
});

consultRoutes.post('/sessions/:id/review', async (c) => {
  const u = c.get('user');
  const s = await mySession(c.req.param('id'), u.id);
  if (s.status !== 'ended' || !s.acceptedAt) throw new ApiError(409, 'BAD_STATE', 'التقييم بعد انتهاء الجلسة فقط');
  const { rating, comment } = parse(z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(300).optional() }), await readJson(c));
  const revieweeId = s.clientId === u.id ? s.advisorId : s.clientId;
  const r = await db.insert(consultReviews).values({ sessionId: s.id, reviewerId: u.id, revieweeId, rating, comment: comment || null }).onConflictDoNothing().returning({ id: consultReviews.id });
  if (!r.length) throw new ApiError(409, 'ALREADY_REVIEWED', 'قيّمت هذه الجلسة من قبل');
  return c.json({ ok: true }, 201);
});
