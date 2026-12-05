// لوحة الأدمن: GET /api/admin/overview  (للقراءة فقط)
// الدخول مسموح فقط للإيميلات الموجودة في متغير ADMIN_EMAILS (مفصولة بفاصلة)
// أو للحساب من نوع staff.
import { Hono } from 'hono';
import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, desc, count, eq, or, inArray, gte, sum } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { db, user, properties, deals, conversations, messages, tickets, advisors, advisorDocuments, reports, favorites, propertyViews } from '../db/index.js';
import { OPEN_STATUSES, systemMessage } from '../lib/dealLogic.js';
import { ApiError, requireAuth, readJson, parse, isAdmin } from '../lib/http.js';
import { PRIVATE_DIR, removeDocFiles } from './consult.js';

export const adminRoutes = new Hono();

adminRoutes.use('*', requireAuth, async (c, next) => {
  const u = c.get('user');
  if (!isAdmin(u)) throw new ApiError(403, 'FORBIDDEN', 'هذه الصفحة للمشرفين فقط');
  await next();
});

const DAY = 86_400_000;
const riyadhDay = (d) => new Date(+d + 3 * 3_600_000).toISOString().slice(0, 10);

// أرقام الرسوم: آخر 14 يوماً (بتوقيت الرياض) + توزيع الصفقات والإعلانات
async function stats() {
  const days = Array.from({ length: 14 }, (_, i) => riyadhDay(Date.now() - (13 - i) * DAY));
  const since = new Date(Date.parse(`${days[0]}T00:00:00+03:00`));
  const perDay = async (t) => {
    const rows = await db.select({ at: t.createdAt }).from(t).where(gte(t.createdAt, since));
    const m = new Map(days.map((d) => [d, 0]));
    for (const r of rows) { const k = riyadhDay(r.at); if (m.has(k)) m.set(k, m.get(k) + 1); }
    return days.map((date) => ({ date, n: m.get(date) }));
  };
  const group = (t, col, where) => db.select({ key: col, n: count() }).from(t).where(where).groupBy(col).orderBy(desc(count()));
  const total = async (t, where) => (await db.select({ n: count() }).from(t).where(where))[0].n;
  const [done] = await db.select({ v: sum(deals.agreedPrice), n: count() }).from(deals).where(eq(deals.status, 'completed'));
  return {
    series: { users: await perDay(user), listings: await perDay(properties), views: await perDay(propertyViews) },
    dealsByStatus: await group(deals, deals.status),
    listingsByType: await group(properties, properties.listingType, eq(properties.status, 'active')),
    topDistricts: (await group(properties, properties.district, eq(properties.status, 'active'))).slice(0, 6),
    activeListings: await total(properties, eq(properties.status, 'active')),
    openReports: await total(reports, inArray(reports.status, ['open', 'reviewing'])),
    openTickets: await total(tickets, inArray(tickets.status, ['open', 'in_review'])),
    pendingAdvisors: await total(advisors, and(eq(advisors.status, 'pending'), eq(advisors.isDemo, false))),
    favorites: await total(favorites),
    completedDeals: done.n,
    completedValue: Number(done.v ?? 0),
  };
}

// أعداد ما ينتظر المشرف (للشارات في الشريط الجانبي)
adminRoutes.get('/badges', async (c) => {
  const total = async (t, where) => (await db.select({ n: count() }).from(t).where(where))[0].n;
  return c.json({
    reports: await total(reports, inArray(reports.status, ['open', 'reviewing'])),
    tickets: await total(tickets, inArray(tickets.status, ['open', 'in_review'])),
    advisors: await total(advisors, and(eq(advisors.status, 'pending'), eq(advisors.isDemo, false))),
  });
});

adminRoutes.patch('/tickets/:id', async (c) => {
  const { status } = parse(z.object({ status: z.enum(['open', 'in_review', 'resolved', 'closed']) }), await readJson(c));
  const r = await db.update(tickets).set({ status }).where(eq(tickets.id, c.req.param('id'))).returning({ id: tickets.id });
  if (!r.length) throw new ApiError(404, 'NOT_FOUND', 'التذكرة غير موجودة');
  return c.json({ ok: true });
});

adminRoutes.get('/overview', async (c) => {
  const n = async (t) => (await db.select({ n: count() }).from(t))[0].n;
  const [users, props, dls, tks] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, phone: user.phone, accountType: user.accountType, createdAt: user.createdAt }).from(user).orderBy(desc(user.createdAt)).limit(200),
    db.select({ id: properties.id, ownerId: properties.ownerId, title: properties.title, listingType: properties.listingType, propertyType: properties.propertyType, district: properties.district, price: properties.price, status: properties.status, createdAt: properties.createdAt }).from(properties).orderBy(desc(properties.createdAt)).limit(200),
    db.select({ id: deals.id, kind: deals.kind, status: deals.status, agreedPrice: deals.agreedPrice, ownerId: deals.ownerId, counterpartyId: deals.counterpartyId, createdAt: deals.createdAt }).from(deals).orderBy(desc(deals.createdAt)).limit(200),
    db.select({ id: tickets.id, subject: tickets.subject, body: tickets.body, dealId: tickets.dealId, status: tickets.status, userId: tickets.userId, createdAt: tickets.createdAt }).from(tickets).orderBy(desc(tickets.createdAt)).limit(100),
  ]);
  return c.json({
    counts: { users: await n(user), properties: await n(properties), deals: await n(deals), conversations: await n(conversations), messages: await n(messages), tickets: await n(tickets), reports: await n(reports) },
    stats: await stats(),
    users, properties: props, deals: dls, tickets: tks,
  });
});

// ---------------- تعديل وحذف ----------------
const ACCOUNT_TYPES = ['individual', 'company', 'staff'];
const PROP_STATUS = ['active', 'reserved', 'closed', 'archived'];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);

// يحذف الصفقات (ومعها العقود والتوقيعات والتقييمات) ويفك ارتباط التذاكر بها
async function removeDeals(tx, dealIds) {
  if (!dealIds.length) return;
  await tx.update(tickets).set({ dealId: null }).where(inArray(tickets.dealId, dealIds));
  await tx.delete(deals).where(inArray(deals.id, dealIds));
}

async function removeProperties(tx, propIds) {
  if (!propIds.length) return;
  const d = await tx.select({ id: deals.id }).from(deals).where(inArray(deals.propertyId, propIds));
  await removeDeals(tx, d.map((x) => x.id));
  await tx.delete(conversations).where(inArray(conversations.propertyId, propIds));
  await tx.delete(properties).where(inArray(properties.id, propIds));
}

adminRoutes.patch('/users/:id', async (c) => {
  const b = await readJson(c);
  const set = {};
  const name = str(b.name, 100);
  if (name) set.name = name;
  if (b.phone !== undefined) set.phone = str(b.phone, 30) || null;
  if (b.accountType !== undefined) {
    if (!ACCOUNT_TYPES.includes(b.accountType)) throw new ApiError(400, 'VALIDATION', 'نوع الحساب غير صحيح');
    set.accountType = b.accountType;
  }
  if (!Object.keys(set).length) throw new ApiError(400, 'VALIDATION', 'لا يوجد شيء للتعديل');
  await db.update(user).set(set).where(eq(user.id, c.req.param('id')));
  return c.json({ ok: true });
});

adminRoutes.delete('/users/:id', async (c) => {
  const id = c.req.param('id');
  if (id === c.get('user').id) throw new ApiError(400, 'VALIDATION', 'ما تقدر تحذف حسابك أنت');
  const docs = await db.select().from(advisorDocuments).where(eq(advisorDocuments.userId, id));
  await db.transaction(async (tx) => {
    const own = (await tx.select({ id: properties.id }).from(properties).where(eq(properties.ownerId, id))).map((x) => x.id);
    const d = await tx.select({ id: deals.id }).from(deals).where(or(eq(deals.ownerId, id), eq(deals.counterpartyId, id), eq(deals.proposedBy, id), own.length ? inArray(deals.propertyId, own) : undefined));
    await removeDeals(tx, d.map((x) => x.id));
    await tx.delete(conversations).where(or(eq(conversations.ownerId, id), eq(conversations.initiatorId, id)));
    await removeProperties(tx, own);
    await tx.delete(user).where(eq(user.id, id));
  });
  await removeDocFiles(docs);
  return c.json({ ok: true });
});

adminRoutes.patch('/properties/:id', async (c) => {
  const b = await readJson(c);
  const set = {};
  const title = str(b.title, 200);
  if (title) set.title = title;
  if (b.price !== undefined) {
    const p = Number(b.price);
    if (!Number.isFinite(p) || p < 0) throw new ApiError(400, 'VALIDATION', 'السعر غير صحيح');
    set.price = Math.round(p);
  }
  if (b.status !== undefined) {
    if (!PROP_STATUS.includes(b.status)) throw new ApiError(400, 'VALIDATION', 'الحالة غير صحيحة');
    set.status = b.status;
  }
  if (!Object.keys(set).length) throw new ApiError(400, 'VALIDATION', 'لا يوجد شيء للتعديل');
  await db.update(properties).set(set).where(eq(properties.id, c.req.param('id')));
  return c.json({ ok: true });
});

adminRoutes.delete('/properties/:id', async (c) => {
  await db.transaction((tx) => removeProperties(tx, [c.req.param('id')]));
  return c.json({ ok: true });
});

adminRoutes.delete('/deals/:id', async (c) => {
  await db.transaction((tx) => removeDeals(tx, [c.req.param('id')]));
  return c.json({ ok: true });
});

// ---------------- مراجعة طلبات المستشارين ----------------
adminRoutes.get('/advisors', async (c) => {
  const rows = await db.select({ a: advisors, name: user.name, email: user.email, phone: user.phone }).from(advisors).innerJoin(user, eq(user.id, advisors.userId)).where(eq(advisors.isDemo, false)).orderBy(desc(advisors.submittedAt)).limit(200);
  const docs = rows.length ? await db.select({ id: advisorDocuments.id, file: advisorDocuments.file }).from(advisorDocuments).where(inArray(advisorDocuments.userId, rows.map((r) => r.a.userId))) : [];
  const ext = new Map(docs.map((d) => [d.id, d.file.split('.').pop()]));
  const items = rows.map((r) => ({
    ...r.a, name: r.name, email: r.email, phone: r.phone,
    reviewDeadline: new Date(+r.a.submittedAt + 24 * 3600 * 1000),
    licenseDocExt: ext.get(r.a.licenseDocId) ?? null, idDocExt: ext.get(r.a.idDocId) ?? null,
  }));
  items.sort((x, y) => Number(y.status === 'pending') - Number(x.status === 'pending'));
  return c.json({ items });
});

// المستندات الخاصة: للمشرف فقط وبدون تخزين في المتصفح. الـ PDF يُنزَّل لأن سياسة الأمان تمنع عرضه داخل الصفحة
const DOC_MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
adminRoutes.get('/documents/:id', async (c) => {
  const [d] = await db.select().from(advisorDocuments).where(eq(advisorDocuments.id, c.req.param('id')));
  if (!d) throw new ApiError(404, 'NOT_FOUND', 'المستند غير موجود');
  const ext = d.file.split('.').pop();
  const buf = await readFile(join(PRIVATE_DIR, d.file)).catch(() => null);
  if (!buf) throw new ApiError(404, 'NOT_FOUND', 'المستند غير موجود');
  return c.body(buf, 200, { 'Content-Type': DOC_MIME[ext], 'Cache-Control': 'private, no-store', 'Content-Disposition': `${ext === 'pdf' ? 'attachment' : 'inline'}; filename="${d.kind}.${ext}"` });
});

adminRoutes.patch('/advisors/:id/checks', async (c) => {
  const b = parse(z.object({ checkIdentity: z.boolean().optional(), checkLicense: z.boolean().optional(), checkDetails: z.boolean().optional() }), await readJson(c));
  if (!Object.keys(b).length) throw new ApiError(400, 'VALIDATION', 'لا يوجد شيء للتعديل');
  const r = await db.update(advisors).set(b).where(and(eq(advisors.userId, c.req.param('id')), eq(advisors.status, 'pending'))).returning({ id: advisors.userId });
  if (!r.length) throw new ApiError(409, 'BAD_STATE', 'الطلب ليس قيد المراجعة');
  return c.json({ ok: true });
});

// لا يُقبل الطلب إلا باكتمال التأكيدات الثلاثة، ولا يعتمد المشرف طلبه بنفسه
adminRoutes.post('/advisors/:id/approve', async (c) => {
  const id = c.req.param('id');
  const me = c.get('user');
  if (id === me.id) throw new ApiError(403, 'FORBIDDEN', 'لا يمكنك اعتماد طلبك بنفسك');
  const [a] = await db.select().from(advisors).where(eq(advisors.userId, id));
  if (!a || a.status !== 'pending') throw new ApiError(409, 'BAD_STATE', 'الطلب ليس قيد المراجعة');
  if (!a.checkIdentity || !a.checkLicense || !a.checkDetails) throw new ApiError(400, 'CHECKS_INCOMPLETE', 'أكمل التأكيدات الثلاثة قبل الاعتماد');
  await db.update(advisors).set({ status: 'approved', reviewedBy: me.id, reviewedAt: new Date(), rejectReason: null, available: true }).where(eq(advisors.userId, id));
  return c.json({ ok: true });
});

// الرفض يشمل إيقاف مستشار معتمد، ويقدر صاحبه يصحح بياناته ويعيد التقديم
adminRoutes.post('/advisors/:id/reject', async (c) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(5, 'اكتب سبب الرفض').max(300) }), await readJson(c));
  const r = await db.update(advisors).set({ status: 'rejected', rejectReason: reason, reviewedBy: c.get('user').id, reviewedAt: new Date() }).where(eq(advisors.userId, c.req.param('id'))).returning({ id: advisors.userId });
  if (!r.length) throw new ApiError(404, 'NOT_FOUND', 'الطلب غير موجود');
  return c.json({ ok: true });
});

// ---------------- بلاغات الاشتباه ----------------
adminRoutes.get('/reports', async (c) => {
  const owner = alias(user, 'owner');
  const rows = await db.select({
    r: reports, reporter: user.name, ownerId: owner.id, ownerName: owner.name,
    title: properties.title, propertyStatus: properties.status, dealStatus: deals.status, price: deals.agreedPrice,
  }).from(reports)
    .innerJoin(user, eq(user.id, reports.reporterId))
    .innerJoin(properties, eq(properties.id, reports.propertyId))
    .innerJoin(owner, eq(owner.id, properties.ownerId))
    .leftJoin(deals, eq(deals.id, reports.dealId))
    .orderBy(desc(reports.createdAt)).limit(200);
  // تكرار البلاغات على نفس المالك مؤشر خطر
  const againstOwner = new Map();
  for (const x of rows) if (x.r.status !== 'dismissed') againstOwner.set(x.ownerId, (againstOwner.get(x.ownerId) ?? 0) + 1);
  const items = rows.map(({ r, ...x }) => ({ ...r, ...x, againstOwner: againstOwner.get(x.ownerId) ?? 0 }));
  items.sort((a, b) => Number(['open', 'reviewing'].includes(b.status)) - Number(['open', 'reviewing'].includes(a.status)));
  return c.json({ items });
});

const decision = z.object({
  status: z.enum(['reviewing', 'resolved', 'dismissed']),
  action: z.enum(['none', 'archive_listing', 'freeze_deal']).default('none'),
  note: z.string().trim().max(300).optional(),
}).refine((v) => v.action === 'none' || v.status === 'resolved', { message: 'الإجراء يكون مع إغلاق البلاغ', path: ['action'] });

adminRoutes.patch('/reports/:id', async (c) => {
  const b = parse(decision, await readJson(c));
  const [r] = await db.select().from(reports).where(eq(reports.id, c.req.param('id')));
  if (!r) throw new ApiError(404, 'NOT_FOUND', 'البلاغ غير موجود');
  if (['resolved', 'dismissed'].includes(r.status)) throw new ApiError(409, 'BAD_STATE', 'البلاغ مغلق');
  if (b.action === 'archive_listing') await db.update(properties).set({ status: 'archived' }).where(eq(properties.id, r.propertyId));
  if (b.action === 'freeze_deal') {
    const [d] = r.dealId ? await db.select().from(deals).where(eq(deals.id, r.dealId)) : [];
    if (!d || !OPEN_STATUSES.includes(d.status)) throw new ApiError(409, 'BAD_STATE', 'لا توجد صفقة جارية لتجميدها');
    await db.update(deals).set({ status: 'disputed' }).where(eq(deals.id, d.id));
    if (d.conversationId) await systemMessage(d.conversationId, c.get('user').id, 'جمّد فريق ضامن هذه الصفقة للمراجعة بعد بلاغ. لا تحوّل أي مبلغ.');
  }
  await db.update(reports).set({ status: b.status, action: b.action, adminNote: b.note || null, resolvedAt: b.status === 'reviewing' ? null : new Date() }).where(eq(reports.id, r.id));
  return c.json({ ok: true });
});
