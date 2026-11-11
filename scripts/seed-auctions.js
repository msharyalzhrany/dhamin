// بيانات تجريبية للمزادات: npm run db:seed:auctions  (لا يكرر إذا كانت موجودة)
import 'dotenv/config';
import { and, asc, count, eq, inArray, like, ne } from 'drizzle-orm';

const { db, auctions, bids, properties, user } = await import('../server/db/index.js');

const [{ n }] = await db.select({ n: count() }).from(auctions);
const people = await db.select({ id: user.id }).from(user).where(like(user.email, '%@demo.dhamin.test'));
const HOUR = 3_600_000;
const plan = [6, 30, 52, 96, 150, -48]; // ساعات حتى الانتهاء (السالب = منتهٍ)
if (n > 0) {
  // مزادات العرض فقط: إذا انتهت كلها نعيد جدولتها لتبقى الصفحة حيّة (لا نمس مزادات المستخدمين)
  const demo = people.length ? await db.select().from(auctions).where(inArray(auctions.ownerId, people.map((u) => u.id))).orderBy(asc(auctions.createdAt)) : [];
  if (demo.length && !demo.some((a) => a.endsAt.getTime() > Date.now())) {
    for (const [i, a] of demo.entries()) await db.update(auctions).set({ endsAt: new Date(Date.now() + (plan[i] ?? 72) * HOUR) }).where(eq(auctions.id, a.id));
    console.log(`أُعيدت جدولة ${demo.length} مزادات تجريبية`);
  } else console.log(`المزادات موجودة (${n}) — لا حاجة للإضافة`);
  process.exit(0);
}

if (people.length < 3) { console.log('شغّل npm run db:seed أولاً'); process.exit(1); }
// إعلانات الحسابات التجريبية فقط: لا يُنشأ مزاد على عقار مستخدم حقيقي
const listings = await db.select().from(properties).where(and(eq(properties.listingType, 'sale'), eq(properties.status, 'active'), ne(properties.propertyType, 'land'), inArray(properties.ownerId, people.map((u) => u.id)))).limit(6);
if (!listings.length) { console.log('شغّل npm run db:seed أولاً'); process.exit(1); }

for (const [i, p] of listings.entries()) {
  const start = Math.round((p.price * 0.85) / 1000) * 1000;
  const step = Math.max(1000, Math.round(p.price * 0.01 / 1000) * 1000);
  const [a] = await db.insert(auctions).values({
    propertyId: p.id, ownerId: p.ownerId, startPrice: start, minIncrement: step,
    endsAt: new Date(Date.now() + (plan[i] ?? 72) * HOUR),
    createdAt: new Date(Date.now() - 72 * HOUR),
  }).returning();
  const bidders = people.filter((u) => u.id !== p.ownerId);
  let amount = start;
  for (let k = 0; k < 2 + (i * 2) % 5; k++) {
    await db.insert(bids).values({ auctionId: a.id, bidderId: bidders[k % bidders.length].id, amount, createdAt: new Date(Date.now() - (60 - k * 6) * HOUR) });
    amount += step * (1 + (k % 2));
  }
}
console.log(`أُضيف ${listings.length} مزادات تجريبية`);
process.exit(0);
