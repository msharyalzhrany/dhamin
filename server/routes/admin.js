// لوحة الأدمن: GET /api/admin/overview  (للقراءة فقط)
// الدخول مسموح فقط للإيميلات الموجودة في متغير ADMIN_EMAILS (مفصولة بفاصلة)
// أو للحساب من نوع staff.
import { Hono } from 'hono';
import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, desc, count, eq, or, inArray } from 'drizzle-orm';
import { db, user, properties, deals, conversations, messages, tickets, advisors, advisorDocuments } from '../db/index.js';
import { ApiError, requireAuth, readJson, parse, isAdmin } from '../lib/http.js';
import { PRIVATE_DIR, removeDocFiles } from './consult.js';

export const adminRoutes = new Hono();

adminRoutes.use('*', requireAuth, async (c, next) => {
  const u = c.get('user');
  if (!isAdmin(u)) throw new ApiError(403, 'FORBIDDEN', 'هذه الصفحة للمشرفين فقط');
  await next();
});

adminRoutes.get('/overview', async (c) => {
  const n = async (t) => (await db.select({ n: count() }).from(t))[0].n;
  const [users, props, dls, tks] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, phone: user.phone, accountType: user.accountType, createdAt: user.createdAt }).from(user).orderBy(desc(user.createdAt)).limit(200),
    db.select({ id: properties.id, title: properties.title, listingType: properties.listingType, propertyType: properties.propertyType, district: properties.district, price: properties.price, status: properties.status, createdAt: properties.createdAt }).from(properties).orderBy(desc(properties.createdAt)).limit(200),
    db.select({ id: deals.id, kind: deals.kind, status: deals.status, agreedPrice: deals.agreedPrice, ownerId: deals.ownerId, counterpartyId: deals.counterpartyId, createdAt: deals.createdAt }).from(deals).orderBy(desc(deals.createdAt)).limit(200),
    db.select({ id: tickets.id, subject: tickets.subject, status: tickets.status, userId: tickets.userId, createdAt: tickets.createdAt }).from(tickets).orderBy(desc(tickets.createdAt)).limit(100),
  ]);
  return c.json({
    counts: { users: await n(user), properties: await n(properties), deals: await n(deals), conversations: await n(conversations), messages: await n(messages), tickets: await n(tickets) },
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
