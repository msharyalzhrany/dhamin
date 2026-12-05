// يربط صور العقارات الحقيقية (public/img/real) بإعلانات الحسابات التجريبية. كل سطر = عقار واحد وكل صوره.
// يعمل مع كل تشغيل ولا يكرر شيئاً، ولا يمس إعلانات المستخدمين ولا الصور المرفوعة (/uploads/...).
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { asc, eq, like } from 'drizzle-orm';

const { db, user, properties, propertyMedia } = await import('../server/db/index.js');

// 'نوع العرض/نوع العقار/الحي': أرقام الصور (الأولى هي الغلاف)
const PHOTOS = {
  'invest/building/al-sharafeyah': [82], 'invest/building/al-faisaliyah': [72, 76], 'invest/building/al-nahda': [78, 79],
  'invest/building/al-ruwais': [75], 'invest/building/al-salamah': [74, 73], 'invest/building/al-aziziyah': [89],

  'sale/land/al-rehab': [98, 99, 100], 'sale/land/al-quwayzah': [94], 'sale/land/ghulail': [155], 'sale/land/dhahban': [87, 85, 86],
  'sale/land/prince-fawaz': [83], 'sale/land/al-bawadi': [88], 'invest/land/ar-rawabi': [93, 95, 90],

  'rent/apartment/al-shati': [130, 123], 'rent/apartment/al-basateen': [142, 140], 'rent/apartment/al-hamra': [139],
  'rent/apartment/al-quwayzah': [136, 138], 'rent/apartment/al-aziziyah': [124], 'rent/apartment/al-zahraa': [118, 132],
  'rent/apartment/as-sawari': [126, 134], 'rent/apartment/prince-sultan': [116, 106], 'rent/apartment/al-salamah': [133],
  'rent/apartment/al-nahda': [150], 'rent/apartment/al-andalus': [109], 'rent/apartment/al-marwah': [127], 'rent/apartment/al-rawdah': [105],
  'sale/apartment/al-andalus': [143, 145, 153, 152, 149], 'sale/apartment/al-rawdah': [121, 120, 117, 114, 125],
  'sale/apartment/al-marwah': [110, 102], 'sale/apartment/al-muhammadiyah': [115, 111], 'sale/apartment/al-fayhaa': [146, 148],
  'sale/apartment/al-hamra': [107], 'sale/apartment/al-salamah': [113], 'sale/apartment/al-nuzlah': [112], 'sale/apartment/al-sulaymaniyah': [144],

  // فيلتا الإطلالة البحرية (الشاطئ وأبحر الشمالية للبيع) تبقيان بصورهما البحرية
  'sale/villa/al-rawdah': [162], 'sale/villa/al-hamdaniyah': [185], 'sale/villa/al-rehab': [186], 'sale/villa/briman': [173],
  'sale/villa/al-yaqut': [177], 'sale/villa/obhur-south': [181], 'sale/villa/al-basateen': [187],
  'rent/villa/al-yaqut': [168], 'rent/villa/briman': [172], 'rent/villa/obhur-north': [164],
};

// فحص ذاتي: كل ملف موجود ولا تُستخدم صورة في إعلانين
const all = Object.values(PHOTOS).flat();
if (new Set(all).size !== all.length) throw new Error('صورة مكررة في أكثر من إعلان');
for (const n of all) if (!existsSync(new URL(`../public/img/real/${n}.jpg`, import.meta.url))) throw new Error(`صورة ناقصة: ${n}.jpg`);

const rows = await db
  .select({ id: properties.id, l: properties.listingType, p: properties.propertyType, d: properties.district })
  .from(properties)
  .innerJoin(user, eq(user.id, properties.ownerId))
  .where(like(user.email, '%@demo.dhamin.test'))
  .orderBy(asc(properties.createdAt), asc(properties.id));

let changed = 0;
const missing = [];
for (const [key, nums] of Object.entries(PHOTOS)) {
  const prop = rows.find((r) => `${r.l}/${r.p}/${r.d}` === key);
  if (!prop) { missing.push(key); continue; }
  const media = await db.select({ url: propertyMedia.url }).from(propertyMedia).where(eq(propertyMedia.propertyId, prop.id)).orderBy(asc(propertyMedia.sortOrder));
  if (media.some((m) => !m.url.startsWith('/img/'))) continue;
  const urls = nums.map((n) => `/img/real/${n}.jpg`);
  if (media.map((m) => m.url).join() === urls.join()) continue;
  await db.transaction(async (tx) => {
    await tx.delete(propertyMedia).where(eq(propertyMedia.propertyId, prop.id));
    await tx.insert(propertyMedia).values(urls.map((url, i) => ({ propertyId: prop.id, url, sortOrder: i })));
  });
  changed++;
}
console.log(changed ? `رُبطت الصور الحقيقية بـ ${changed} إعلان` : 'صور الإعلانات محدّثة مسبقاً');
if (missing.length) console.log('إعلانات تجريبية غير موجودة:', missing.join(', '));
process.exit(0);
