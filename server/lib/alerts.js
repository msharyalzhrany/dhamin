// تنبيهات المفضلة: انخفاض السعر، أو وصول عرض جديد (اقتراح صفقة أو مزايدة) على عقار محفوظ
import { and, eq, isNull, notInArray } from 'drizzle-orm';
import { db, alerts, favorites } from '../db/index.js';

// kind: price_drop | new_offer. السعر لا يُمرَّر لعروض الصفقات لأنها خاصة بين طرفيها؛ المزايدات علنية
export async function notifyFavorites(propertyId, kind, { exclude, oldPrice = null, newPrice = null }) {
  const fans = await db.select({ userId: favorites.userId }).from(favorites)
    .where(and(eq(favorites.propertyId, propertyId), notInArray(favorites.userId, exclude)));
  for (const { userId } of fans) {
    // تنبيه واحد غير مقروء لكل (شخص، عقار، نوع) حتى لا تتراكم المزايدات
    const same = and(eq(alerts.userId, userId), eq(alerts.propertyId, propertyId), eq(alerts.kind, kind), isNull(alerts.readAt));
    const [prev] = await db.select().from(alerts).where(same);
    if (prev) await db.delete(alerts).where(same);
    await db.insert(alerts).values({ userId, propertyId, kind, oldPrice: prev?.oldPrice ?? oldPrice, newPrice });
  }
}
