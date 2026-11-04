// 12 مستشاراً تجريبياً لعرض الدليل: npm run db:seed:advisors  (لا يكرر الموجود)
// للحذف الكامل: npm run db:seed:advisors -- --remove
// يظهرون في الموقع بوسم "حساب تجريبي"، بلا رقم رخصة ولا تقييمات، حتى لا يُخلط بينهم وبين مستشار حقيقي.
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { eq, inArray, like } from 'drizzle-orm';

const { db, user, profiles, advisors } = await import('../server/db/index.js');
const { auth } = await import('../server/auth.js');

const DOMAIN = '@advisors.demo.dhamin.test';
const LOGIN_FILE = './data/demo-advisors-login.txt';

const PEOPLE = [
  ['فهد العتيبي', 14, 210, 'شمال جدة وأبحر', ['residential', 'investment'], 'أساعد الأسر على اختيار السكن المناسب لميزانيتها واحتياجها، مع مقارنة واضحة بين الأحياء والخيارات المتاحة.'],
  ['نورة الشهري', 9, 95, 'الشاطئ والروضة والزهراء', ['residential', 'rental'], 'أركز على الشقق والفلل في أحياء وسط وشمال جدة، وأبسّط لك خطوات القرار من المعاينة حتى توقيع العقد.'],
  ['عبدالله الغامدي', 18, 340, 'وسط جدة وشارع التحلية', ['commercial', 'investment'], 'خبرتي في المحلات والمكاتب والمباني التجارية، وأساعدك في قراءة الموقع والعائد المتوقع قبل الالتزام.'],
  ['ريم الحربي', 7, 60, 'أبحر الشمالية والجنوبية', ['residential', 'land'], 'أهتم بمشاريع أبحر والواجهات البحرية، وأوضح لك الفروق بين الأراضي والوحدات الجاهزة وما يناسب هدفك.'],
  ['سعود القحطاني', 12, 180, 'شرق جدة والسامر', ['land', 'investment'], 'متخصص في الأراضي والمخططات الجديدة، وأساعدك على تقييم الموقع وخيارات التطوير قبل الشراء.'],
  ['هند الزهراني', 11, 130, 'الحمراء والأندلس', ['residential', 'investment'], 'أقدم قراءة هادئة لخيارات السكن والاستثمار الصغير، بأسلوب واضح يساعدك على اتخاذ قرار مطمئن.'],
  ['ماجد المالكي', 16, 275, 'جنوب جدة والخمرة', ['commercial', 'land'], 'أعمل مع المستودعات والأراضي التجارية جنوب جدة، وأراجع معك الاستخدام المناسب ومتطلبات الموقع.'],
  ['لمى باعشن', 6, 48, 'البلد والكندرة', ['commercial', 'rental'], 'أساعد أصحاب الأعمال في اختيار مواقع مناسبة في وسط المدينة التاريخي، وأراجع معهم بنود الإيجار الأساسية.'],
  ['تركي السلمي', 10, 120, 'النعيم والمحمدية', ['residential', 'rental'], 'أساعد المستأجرين والملاك على فهم الأسعار الدارجة وتجهيز عقد إيجار واضح يحفظ حقوق الطرفين.'],
  ['دانة الجهني', 8, 72, 'الصفا والمروة والفيحاء', ['residential', 'investment'], 'أهتم بالمشترين لأول مرة، وأرتب معك الأولويات والميزانية خطوة بخطوة حتى تتضح الصورة.'],
  ['خالد باوزير', 20, 410, 'جدة كاملة', ['investment', 'commercial'], 'أساعد المستثمرين على مقارنة الفرص وفهم المخاطر والعائد، مع نظرة عامة على حركة السوق في جدة.'],
  ['أمل الثقفي', 5, 35, 'السلامة والبوادي', ['rental', 'residential'], 'أركز على الإيجار السكني للعائلات، وأساعدك في المقارنة بين الخيارات ومراجعة تفاصيل الوحدة قبل التوقيع.'],
];

const demoUsers = () => db.select({ id: user.id }).from(user).where(like(user.email, `%${DOMAIN}`));

if (process.argv.includes('--remove')) {
  const ids = (await demoUsers()).map((u) => u.id);
  if (ids.length) await db.delete(user).where(inArray(user.id, ids));
  rmSync(LOGIN_FILE, { force: true });
  console.log(`حُذف ${ids.length} حساب تجريبي`);
  process.exit(0);
}

const password = randomBytes(12).toString('hex');
let added = 0;
for (const [i, [name, yearsExperience, dealsCount, activityArea, specialties, bio]] of PEOPLE.entries()) {
  const n = String(i + 1).padStart(2, '0');
  const email = `advisor${n}${DOMAIN}`;
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (exists) continue;
  const { user: u } = await auth.api.signUpEmail({ body: { name, email, password } });
  await db.insert(profiles).values({ userId: u.id, avatarUrl: `/img/advisors/${n}.svg`, bio }).onConflictDoUpdate({ target: profiles.userId, set: { avatarUrl: `/img/advisors/${n}.svg`, bio } });
  await db.insert(advisors).values({
    userId: u.id, status: 'approved', isDemo: true, yearsExperience, dealsCount, activityArea, specialties, bio,
    licenseNumber: `DEMO-${n}`, licenseExpiry: '2099-12-31', licenseDocId: '', idDocId: '', submittedAt: new Date(),
  });
  added++;
}
if (added) {
  mkdirSync('./data', { recursive: true });
  writeFileSync(LOGIN_FILE, `كلمة مرور الحسابات التجريبية الجديدة: ${password}\nالبريد: advisor01${DOMAIN} حتى advisor12${DOMAIN}\n`);
}
console.log(`أُضيف ${added} مستشار تجريبي`);
process.exit(0);
