# ضامن | Dhamin — منصة الوساطة العقارية (جدة / الأفراد)

موقع كامل: **واجهة** (React + Vite + Tailwind) + **باك اند** (Hono + Better Auth) + **قاعدة بيانات** (SQLite عبر Drizzle).
عربي/إنجليزي، دارك مود، تكبير/تصغير الخط. الألوان: `#39AB79 #041C16 #FFFFFF #F3F5F5 #000000`.

> للشرح الكامل من الألف إلى الياء (خاصة الباك اند، وأين تكتب الربط وأين تكتب الـ API): اقرأ **GUIDE.md**.

## التشغيل على جهازك (ويندوز)
1. ثبّت Node.js (نسخة LTS) من nodejs.org.
2. افتح الفولدر `PROJECT 379` في الترمنال (Terminal) واكتب:
```
npm install
npm run setup        # ينشئ ملف .env بمفتاح سري + جداول قاعدة البيانات
npm run db:seed      # (اختياري) بيانات تجريبية: مستخدمون وعقارات وصفقات
npm run dev          # يشغّل السيرفر + الواجهة معاً
```
3. افتح **http://localhost:5173**

حسابات تجريبية (كلمة المرور `Demo@12345`): `khalid@demo.dhamin.test` ، `sara@demo.dhamin.test` ، `abdullah@demo.dhamin.test` ...

## أوامر مهمة
| الأمر | وظيفته |
|---|---|
| `npm run dev` | تطوير (سيرفر :3000 + واجهة :5173) |
| `npm run build` | يبني الواجهة في مجلد `dist` |
| `npm start` | تشغيل الإنتاج: يحدّث الجداول ثم يشغّل السيرفر (يقدّم `dist`) |
| `npm run db:push` | يطبّق تعديلات `server/db/schema.js` على القاعدة |
| `npm run db:studio` | متصفح بيانات (Drizzle Studio) لرؤية الجداول |
| `npm run db:seed -- --reset` | إعادة بناء البيانات التجريبية |
| `node scripts/smoke-test.js` | اختبار آلي للـ API |

## الهيكل
```
PROJECT 379/
├─ server/        ← الباك اند: server.js، auth.js، routes/ (الـ API)، db/schema.js (الجداول)، lib/
├─ src/           ← الواجهة: pages/ (الصفحات)، components/، providers/، lib/api.ts (الربط)
├─ public/        ← صور وشعارات ثابتة (public/brand = ملفات الهوية)
├─ scripts/       ← setup.js، seed.js، smoke-test.js
├─ data/          ← قاعدة البيانات والصور المرفوعة (لا ترفعه على GitHub)
├─ vite.config.ts ← تمرير /api للسيرفر أثناء التطوير
└─ .env           ← الإعدادات السرية
```

## النشر المجاني (Render + Turso)
1. ارفع المشروع على GitHub (الـ `.gitignore` يمنع رفع `.env` و`data`).
2. **Turso** (قاعدة مجانية بلا بطاقة): أنشئ قاعدة، ثم انسخ رابطها `libsql://...` وأنشئ لها توكن.
3. من جهازك انقل البيانات المحلية: ضع `TARGET_DATABASE_URL` و`TARGET_DATABASE_AUTH_TOKEN` ثم شغّل `npm run db:migrate-remote`.
4. **Render**: New + > Blueprint، اختر المستودع (يقرأ `render.yaml`)، ثم الصق `DATABASE_URL` و`DATABASE_AUTH_TOKEN` و`ADMIN_EMAILS`. المفتاح السري يولّده Render.
5. الخطة المجانية تنام بعد 15 دقيقة بدون زيارات (أول فتح بعدها يتأخر نحو دقيقة)، والقرص مؤقت: الصور التي يرفعها المستخدمون تُحذف عند إعادة التشغيل.

## صور العروض (جدة)
ضع صورك الحقيقية في `public/img/listings/<الحي أو نوع العقار>/` ثم `npm run db:seed -- --reset` (التفاصيل في `public/img/listings/README.md`).
"# dhamin" 
