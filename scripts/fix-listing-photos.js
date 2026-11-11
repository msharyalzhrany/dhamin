// يستبدل صور المدينة الافتراضية (/img/seed/...) في إعلانات الشقق والفلل بصور شقق وفلل.
// يعمل مع كل تشغيل للموقع ولا يكرر شيئاً: بعد التحديث لا يبقى رابط /img/seed/ لهذه الأنواع.
// لا يمس صور المستخدمين المرفوعة (/uploads/...).
import 'dotenv/config';
import { readdirSync } from 'node:fs';
import { and, asc, eq, like, inArray } from 'drizzle-orm';

const { db, properties, propertyMedia } = await import('../server/db/index.js');

const root = new URL('../public/img/listings/', import.meta.url);
const pick = (type) => {
  try { return readdirSync(new URL(`${type}/`, root)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort(); } catch { return []; }
};

let changed = 0;
for (const type of ['apartment', 'villa']) {
  const files = pick(type);
  if (!files.length) continue;
  const rows = await db
    .select({ mediaId: propertyMedia.id, url: propertyMedia.url, propertyId: properties.id })
    .from(propertyMedia)
    .innerJoin(properties, eq(properties.id, propertyMedia.propertyId))
    .where(and(eq(properties.propertyType, type), like(propertyMedia.url, '/img/seed/%')))
    .orderBy(asc(properties.createdAt), asc(properties.id));
  // نبدأ من بعد الصور المستخدمة فعلاً حتى لا تتكرر قدر الإمكان
  const used = new Set(
    (await db.select({ url: propertyMedia.url }).from(propertyMedia).innerJoin(properties, eq(properties.id, propertyMedia.propertyId)).where(and(eq(properties.propertyType, type), like(propertyMedia.url, `/img/listings/${type}/%`)))).map((r) => r.url),
  );
  const free = files.map((f) => `/img/listings/${type}/${f}`).filter((u) => !used.has(u));
  const pool = free.length ? free : files.map((f) => `/img/listings/${type}/${f}`);
  for (const [i, r] of rows.entries()) {
    await db.update(propertyMedia).set({ url: pool[i % pool.length] }).where(eq(propertyMedia.id, r.mediaId));
    changed++;
  }
}
console.log(changed ? `حُدّثت صور ${changed} إعلان (شقق وفلل)` : 'صور الشقق والفلل محدّثة مسبقاً');
process.exit(0);
