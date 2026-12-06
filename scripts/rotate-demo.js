// تبديل كلمات مرور الحسابات التجريبية (@demo.dhamin.test) — كلمة الديمو القديمة موجودة في تاريخ git العام.
//   node scripts/rotate-demo.js                          معاينة الثمانية: لا يغيّر شيئاً
//   node scripts/rotate-demo.js --apply                  تبديل الثمانية (كلمات عشوائية تُتخلّص منها)
//   node scripts/rotate-demo.js --one <بريد>             معاينة حساب واحد: لا يغيّر شيئاً
//   node scripts/rotate-demo.js --one <بريد> --apply     إصدار كلمة جديدة لحساب واحد، تظهر مرة واحدة في الطرفية فقط
//   node scripts/rotate-demo.js --restore <ملف>          تراجع: يعيد الهاش القديم للحسابات الموجودة في النسخة فقط
// على القاعدة المنشورة: node scripts/publish-accounts.js demo <نفس الخيارات>
// كل تنفيذ يكتب نسخة احتياطية لهاشات الحسابات التي سيغيّرها فقط، ثم يتحقق، ولا يحفظ أي كلمة مرور في ملف أو سجل.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { and, eq, inArray } from 'drizzle-orm';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2).filter((a) => a !== 'demo');
const SUFFIX = '@demo.dhamin.test'; // مع @: يستثني حسابات المستشارين (@advisors.demo.dhamin.test)
const EXPECTED = 8;
const OLD_DEMO_PASSWORD = 'Demo@12345';
const apply = args.includes('--apply');
const oneAt = args.indexOf('--one');
const oneEmail = oneAt >= 0 ? (args[oneAt + 1] ?? '').toLowerCase() : null;
assert.ok(oneAt < 0 || (oneEmail && !oneEmail.startsWith('--')), 'اكتب البريد بعد --one');

const { auth } = await import('../server/auth.js');
const { db, user, account, session } = await import('../server/db/index.js');
const ctx = await auth.$context;
const where = process.env.DATABASE_URL?.startsWith('libsql') ? 'القاعدة المنشورة' : 'القاعدة المحلية';

const isDemo = (u) => u.email.toLowerCase().endsWith(SUFFIX) && u.accountType !== 'staff';
const credRows = async (ids) => ids.length
  ? db.select().from(account).where(and(inArray(account.userId, ids), eq(account.providerId, 'credential')))
  : [];
// بصمة كل الحسابات خارج المستهدفين (الحسابات التجريبية الأخرى تدخل فيها): يجب ألا تتغير
async function othersFingerprint(excludeIds) {
  const others = (await db.select().from(user)).filter((u) => !excludeIds.includes(u.id));
  const rows = (await credRows(others.map((u) => u.id))).sort((a, b) => a.id.localeCompare(b.id));
  return { count: others.length, hash: createHash('sha256').update(rows.map((r) => `${r.id}:${r.password}`).join('|')).digest('hex') };
}

if (args[0] === '--restore') {
  const file = args[1];
  assert.ok(file, 'اكتب مسار ملف النسخة الاحتياطية بعد --restore');
  const bak = JSON.parse(readFileSync(file, 'utf8'));
  assert.ok(bak.rows?.length, 'ملف النسخة الاحتياطية غير صالح');
  for (const r of bak.rows) {
    assert.ok(r.email.endsWith(SUFFIX), `رفض: ${r.email} ليس حساباً تجريبياً`);
    const res = await db.update(account).set({ password: r.password }).where(and(eq(account.id, r.accountId), eq(account.providerId, 'credential')));
    assert.ok((res.rowsAffected ?? 1) === 1, `لم يُعثر على الحساب ${r.email}`);
  }
  console.log(`${where}: أُعيد الهاش القديم لـ ${bak.rows.length} حساب (${bak.rows.map((r) => r.email).join('، ')}) من ${file}`);
  process.exit(0);
}

const demoUsers = (await db.select().from(user)).filter(isDemo).sort((a, b) => a.email.localeCompare(b.email));
let targets = demoUsers;
if (oneEmail) {
  targets = demoUsers.filter((u) => u.email.toLowerCase() === oneEmail);
  assert.equal(targets.length, 1, `${oneEmail} ليس حساباً تجريبياً موجوداً (يجب أن ينتهي بـ ${SUFFIX})`);
} else {
  assert.equal(demoUsers.length, EXPECTED, `المتوقع ${EXPECTED} حسابات تجريبية بالضبط، وُجد ${demoUsers.length}. لم يتغير شيء`);
}
console.log(`${where} — ${oneEmail ? 'الحساب المستهدف' : `الحسابات المستهدفة (${targets.length})`}:`);
for (const u of targets) console.log(`  ${u.email.padEnd(34)} ${u.accountType}  ${u.name}`);
assert.ok(targets.every((u) => u.email.endsWith(SUFFIX) && u.accountType !== 'staff'), 'حساب خارج النطاق التجريبي');
const creds = await credRows(targets.map((u) => u.id));
assert.equal(creds.length, targets.length, 'كل حساب مستهدف يجب أن يكون له حساب كلمة مرور واحد');
const sessionsOf = (await db.select({ id: session.id }).from(session).where(inArray(session.userId, targets.map((u) => u.id)))).length;

if (!apply) {
  console.log(`\nمعاينة فقط، لم يتغير شيء. عند --apply: يُبدَّل هاش ${targets.length} حساب، وتُحذف ${sessionsOf} جلسة مفتوحة لهم فقط${oneEmail ? '، وتظهر الكلمة الجديدة مرة واحدة في هذه الطرفية' : '، والكلمات الجديدة تُتخلّص منها'}.`);
  process.exit(0);
}

// أي انقطاع (شبكة/قاعدة) بعد بدء التبديل يطبع طريقة التعافي بدل ترك الحساب بكلمة مجهولة
let file = '';
const fresh = new Map();
let started = false;
const unverified = [];
try {
// 1) نسخة احتياطية لهاشات المستهدفين فقط — data/ خارج git
const ids = targets.map((u) => u.id);
const before = await othersFingerprint(ids);
mkdirSync('data/backups', { recursive: true });
file = `data/backups/demo-credentials-${oneEmail ? 'one-' : ''}${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify({ where, at: new Date().toISOString(), rows: creds.map((c) => ({ accountId: c.id, email: targets.find((u) => u.id === c.userId).email, password: c.password })) }, null, 1));
assert.equal(JSON.parse(readFileSync(file, 'utf8')).rows.length, targets.length, 'فشلت كتابة النسخة الاحتياطية');
console.log(`
نسخة احتياطية: ${file}`);

// 2) التبديل: كلمة عشوائية فريدة لكل حساب + إنهاء جلساته القديمة
const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const gen = () => Array.from({ length: 21 }, () => abc[randomInt(abc.length)]).join('');
for (const u of targets) fresh.set(u.id, gen());
assert.equal(new Set(fresh.values()).size, targets.length, 'كلمات غير فريدة');
started = true;
for (const u of targets) {
  unverified.push(u.id); // من هنا قد يكون هاشه تغيّر ولو انقطع الرد
  await ctx.internalAdapter.updatePassword(u.id, await ctx.password.hash(fresh.get(u.id)));
  await db.delete(session).where(eq(session.userId, u.id));
}

// 3) التحقق: الجديدة تعمل، والقديمة مرفوضة، وكل من عداهم لم يتغيروا
let bad = 0;
for (const u of targets) {
  const okNew = await auth.api.signInEmail({ body: { email: u.email, password: fresh.get(u.id) } }).then((r) => !!r.user, () => false);
  const okOld = await auth.api.signInEmail({ body: { email: u.email, password: OLD_DEMO_PASSWORD } }).then((r) => !!r.user, () => false);
  await db.delete(session).where(eq(session.userId, u.id)); // جلسة التحقق نفسها
  console.log(`  ${okNew && !okOld ? 'OK  ' : 'FAIL'} ${u.email}  (الجديدة تعمل: ${okNew}، القديمة مرفوضة: ${!okOld})`);
  if (!(okNew && !okOld)) bad++;
}
const after = await othersFingerprint(ids);
const untouched = before.count === after.count && before.hash === after.hash;
console.log(`  ${untouched ? 'OK  ' : 'FAIL'} الحسابات الأخرى (${after.count}) لم تتغير`);
if (bad || !untouched) throw new Error('فشل التحقق');
console.log(`
تم: بُدّلت كلمة مرور ${targets.length} حساب. للتراجع: --restore ${file}`);
if (oneEmail) {
  // تظهر هنا فقط: لا ملف ولا سجل. انسخها الآن إلى مدير كلمات المرور ثم امسح الطرفية (cls)
  process.stdout.write(`
كلمة المرور الجديدة لـ ${oneEmail} (لن تظهر مرة ثانية):
${fresh.get(targets[0].id)}
`);
}
} catch (e) {
  console.error(`
توقفت العملية: ${e.cause?.message ?? e.message}`);
  if (!started) console.error('لم يبدأ التبديل: لم يتغير شيء في القاعدة. أعد المحاولة.');
  else {
    console.error(`قد تكون ${oneEmail ? 'كلمة هذا الحساب' : 'كلمات الحسابات'} تغيّرت قبل التوقف. للتعافي (بالترتيب):`);
    console.error(`  1) أعد الأمر نفسه: يصدر ${oneEmail ? 'كلمة جديدة تُطبع لك' : 'كلمات جديدة عشوائية'} ويتحقق (آمن لتكراره).`);
    console.error(`  2) أو تراجع للهاش القديم (الكلمة القديمة المكشوفة!): node scripts/rotate-demo.js --restore ${file}`);
    if (oneEmail && unverified.length) {
      // الكلمة قد تكون صالحة رغم انقطاع التحقق: تُعرض مرة واحدة هنا فقط
      process.stderr.write(`
الكلمة التي حاول السكربت تعيينها (غير مؤكدة؛ جرّبها، وإن فشلت نفّذ 1 أو 2):
${fresh.get(targets[0].id)}
`);
    }
  }
  process.exit(1);
}
process.exit(0);
