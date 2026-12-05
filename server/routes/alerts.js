// تنبيهاتي: GET /api/alerts (أحدث 50 + عدد غير المقروء) · POST /api/alerts/read (تعليم الكل مقروءاً)
import { Hono } from 'hono';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db, alerts, properties } from '../db/index.js';
import { requireAuth } from '../lib/http.js';
import { mediaSummary } from '../lib/dealLogic.js';

export const alertsRoutes = new Hono();
alertsRoutes.use('*', requireAuth);

alertsRoutes.get('/', async (c) => {
  const u = c.get('user');
  const rows = await db.select({ a: alerts, p: { id: properties.id, title: properties.title, listingType: properties.listingType, propertyType: properties.propertyType, district: properties.district, price: properties.price, status: properties.status } })
    .from(alerts).innerJoin(properties, eq(properties.id, alerts.propertyId))
    .where(eq(alerts.userId, u.id)).orderBy(desc(alerts.createdAt)).limit(50);
  const media = await mediaSummary([...new Set(rows.map((r) => r.p.id))]);
  const [{ n }] = await db.select({ n: count() }).from(alerts).where(and(eq(alerts.userId, u.id), isNull(alerts.readAt)));
  return c.json({ unread: n, items: rows.map(({ a, p }) => ({ id: a.id, kind: a.kind, oldPrice: a.oldPrice, newPrice: a.newPrice, createdAt: a.createdAt, read: !!a.readAt, property: { ...p, cover: media.get(p.id)?.cover ?? null } })) });
});

alertsRoutes.post('/read', async (c) => {
  await db.update(alerts).set({ readAt: new Date() }).where(and(eq(alerts.userId, c.get('user').id), isNull(alerts.readAt)));
  return c.json({ ok: true });
});
