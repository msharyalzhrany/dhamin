// بلاغ «صفقة أو إعلان مشبوه»: POST /api/reports {dealId | propertyId, reason, details?}. المعالجة من لوحة الأدمن
import { Hono } from 'hono';
import { z } from 'zod';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db, reports, properties } from '../db/index.js';
import { requireAuth, readJson, parse, ApiError } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { getDealFor } from '../lib/dealLogic.js';

export const REPORT_REASONS = ['fake_listing', 'payment_fraud', 'outside_platform', 'impersonation', 'other'];

const schema = z
  .object({
    dealId: z.string().min(1).optional(),
    propertyId: z.string().min(1).optional(),
    reason: z.enum(REPORT_REASONS, { error: 'اختر سبب البلاغ' }),
    details: z.string().trim().max(500).optional(),
  })
  .refine((v) => !!v.dealId !== !!v.propertyId, { message: 'حدد صفقة أو إعلاناً', path: ['dealId'] })
  .refine((v) => v.reason !== 'other' || (v.details?.length ?? 0) >= 3, { message: 'اكتب التفاصيل', path: ['details'] });

export const reportsRoutes = new Hono();
reportsRoutes.use('*', requireAuth);

reportsRoutes.post('/', rateLimit({ name: 'report', max: 10, windowMs: 3_600_000, key: (c) => c.get('user').id }), async (c) => {
  const u = c.get('user');
  const b = parse(schema, await readJson(c));
  let propertyId = b.propertyId;
  if (b.dealId) propertyId = (await getDealFor(b.dealId, u.id)).propertyId; // طرفا الصفقة فقط
  else {
    const [p] = await db.select({ ownerId: properties.ownerId, status: properties.status }).from(properties).where(eq(properties.id, propertyId));
    if (!p || p.status === 'archived' || p.status === 'deleted') throw new ApiError(404, 'NOT_FOUND', 'العقار غير موجود');
    if (p.ownerId === u.id) throw new ApiError(400, 'OWN_PROPERTY', 'هذا إعلانك');
  }
  const [dup] = await db.select({ id: reports.id }).from(reports).where(and(eq(reports.reporterId, u.id), eq(reports.propertyId, propertyId),
    b.dealId ? eq(reports.dealId, b.dealId) : isNull(reports.dealId), inArray(reports.status, ['open', 'reviewing'])));
  if (dup) throw new ApiError(409, 'ALREADY_REPORTED', 'بلاغك السابق ما زال قيد المراجعة');
  const [r] = await db.insert(reports).values({ reporterId: u.id, propertyId, dealId: b.dealId ?? null, reason: b.reason, details: b.details || null }).returning({ id: reports.id });
  return c.json({ id: r.id }, 201);
});
