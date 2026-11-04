// إحصاءات عامة للصفحة الرئيسية: GET /api/stats
import { Hono } from 'hono';
import { eq, count, countDistinct, notInArray } from 'drizzle-orm';
import { db, user, properties, deals, advisors } from '../db/index.js';

export const statsRoutes = new Hono();

statsRoutes.get('/', async (c) => {
  const [{ n: activeListings, d: districts }] = await db
    .select({ n: count(), d: countDistinct(properties.district) })
    .from(properties)
    .where(eq(properties.status, 'active'));
  const [{ n: completedDeals }] = await db.select({ n: count() }).from(deals).where(eq(deals.status, 'completed'));
  // حسابات عرض المستشارين لا تُحسب ضمن الأعضاء
  const [{ n: members }] = await db.select({ n: count() }).from(user).where(notInArray(user.id, db.select({ id: advisors.userId }).from(advisors).where(eq(advisors.isDemo, true))));
  return c.json({ activeListings, completedDeals, members, districts });
});
