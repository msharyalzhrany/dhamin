// مزادات العرض: نبقي دائماً عدداً جارياً منها. لا نمس مزادات المستخدمين ولا المزادات التجريبية الجارية.
import { asc, eq, inArray, like } from 'drizzle-orm';
import { db, auctions, user } from '../db/index.js';

const HOUR = 3_600_000;
export const DEMO_PLAN = [6, 30, 52, 96, 150, -48]; // ساعات حتى الانتهاء (السالب = يبقى منتهياً)
const MIN_LIVE = 3;

export async function rearmDemoAuctions() {
  const people = await db.select({ id: user.id }).from(user).where(like(user.email, '%@demo.dhamin.test'));
  if (!people.length) return 0;
  const demo = await db.select().from(auctions).where(inArray(auctions.ownerId, people.map((u) => u.id))).orderBy(asc(auctions.createdAt));
  const now = Date.now();
  if (demo.filter((a) => a.endsAt.getTime() > now).length >= MIN_LIVE) return 0;
  let n = 0;
  for (const [i, a] of demo.entries()) {
    const hours = DEMO_PLAN[i % DEMO_PLAN.length];
    if (hours < 0 || a.endsAt.getTime() > now) continue;
    await db.update(auctions).set({ endsAt: new Date(now + hours * HOUR) }).where(eq(auctions.id, a.id));
    n++;
  }
  return n;
}
