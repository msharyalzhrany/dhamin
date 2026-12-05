// حسابات فريق المشروع وحساب الأدمن:  node scripts/team-accounts.js
// البيانات الشخصية في data/team.json (غير مرفوع إلى GitHub). كلمات المرور تُولَّد وتُكتب في data/accounts.txt فقط.
// آمن للتكرار: الحساب الموجود لا تتغير كلمة مروره. على القاعدة المنشورة: اضبط DATABASE_URL و DATABASE_AUTH_TOKEN قبل التشغيل.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { and, asc, eq, inArray, like } from 'drizzle-orm';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { auth } = await import('../server/auth.js');
const { db, user, profiles, properties, propertyMedia, deals, conversations, auctions } = await import('../server/db/index.js');

const team = JSON.parse(readFileSync('data/team.json', 'utf8'));
const DEMO = '%@demo.dhamin.test';
const out = [];

async function account({ name, email, phone, accountType, login }) {
  email = email.toLowerCase();
  let [u] = await db.select().from(user).where(eq(user.email, email));
  if (!u) {
    const password = randomBytes(12).toString('base64url');
    await auth.api.signUpEmail({ body: { name, email, password } });
    assert.ok((await auth.api.signInEmail({ body: { email, password } })).user, `تعذّر الدخول بالحساب ${name}`);
    [u] = await db.select().from(user).where(eq(user.email, email));
    out.push(`${name}\n  الدخول: ${login ?? email}\n  كلمة المرور: ${password}\n`);
  } else console.log(`موجود مسبقاً (كلمة مروره لم تتغير): ${name}`);
  const set = { ...(u.name !== name && { name }), ...(accountType && { accountType }), ...(phone && !u.phone && { phone: '+966' + phone.replace(/^(?:\+?966|0)/, '') }) };
  if (Object.keys(set).length) await db.update(user).set(set).where(eq(user.id, u.id));
  await db.insert(profiles).values({ userId: u.id }).onConflictDoNothing();
  return u;
}

// ينقل للعضو إعلانات تجريبية نشطة لها صور حقيقية ولا ترتبط بصفقة أو محادثة أو مزاد (لا نكرر الإعلانات)
async function giveListings(u, name) {
  if ((await db.select({ id: properties.id }).from(properties).where(and(eq(properties.ownerId, u.id), eq(properties.status, 'active'))).limit(1)).length) return;
  const rows = await db.select({ id: properties.id, l: properties.listingType, p: properties.propertyType }).from(properties)
    .innerJoin(user, eq(user.id, properties.ownerId))
    .where(and(like(user.email, DEMO), eq(properties.status, 'active'))).orderBy(asc(properties.createdAt), asc(properties.id));
  const busy = new Set();
  for (const t of [deals, conversations, auctions]) for (const r of await db.select({ id: t.propertyId }).from(t)) busy.add(r.id);
  const real = new Set((await db.select({ id: propertyMedia.propertyId }).from(propertyMedia).where(like(propertyMedia.url, '/img/real/%'))).map((r) => r.id));
  const free = rows.filter((r) => real.has(r.id) && !busy.has(r.id));
  const picked = ['sale/apartment', 'rent/apartment', 'sale/villa'].map((k) => free.find((r) => `${r.l}/${r.p}` === k)).filter(Boolean);
  if (picked.length) await db.update(properties).set({ ownerId: u.id }).where(inArray(properties.id, picked.map((r) => r.id)));
  console.log(`${name}: ${picked.length} إعلانات`);
}

await account({ name: team.admin.name, email: `${team.admin.username}@dhamin.test`, login: team.admin.username, accountType: 'staff' });
for (const m of team.members) await giveListings(await account(m), m.name);
for (const m of team.members) {
  const [u] = await db.select().from(user).where(eq(user.email, m.email.toLowerCase()));
  const n = (await db.select({ id: properties.id }).from(properties).where(and(eq(properties.ownerId, u.id), eq(properties.status, 'active')))).length;
  assert.ok(n > 0 && u.phone, `${m.name}: بلا إعلان نشط أو بلا جوال`);
}

if (out.length) {
  appendFileSync('data/accounts.txt', `# ${process.env.DATABASE_URL?.startsWith('libsql') ? 'القاعدة المنشورة' : 'النسخة المحلية'} — ${new Date().toISOString().slice(0, 10)}\n${out.join('')}\n`);
  console.log(`أُنشئ ${out.length} حساب. بيانات الدخول في data/accounts.txt`);
}
process.exit(0);
