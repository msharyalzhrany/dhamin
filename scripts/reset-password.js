// كلمة مرور جديدة لعضو من فريق المشروع (data/team.json):  node scripts/reset-password.js <بداية بريده>
// على القاعدة المنشورة:  node scripts/publish-accounts.js <بداية بريده>
import 'dotenv/config';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const who = (process.argv[2] ?? '').toLowerCase();
const team = JSON.parse(readFileSync('data/team.json', 'utf8'));
// «admin» = حساب الإدارة، وبريده الداخلي مبني من اسم المستخدم
const found = who === 'admin' ? [{ name: team.admin.name, email: `${team.admin.username}@dhamin.test` }] : team.members.filter((m) => who && m.email.toLowerCase().startsWith(who));
assert.equal(found.length, 1, 'اكتب admin أو بداية بريد عضو واحد من data/team.json');
const email = found[0].email.toLowerCase();

const { auth } = await import('../server/auth.js');
const { db, user } = await import('../server/db/index.js');
const [u] = await db.select().from(user).where(eq(user.email, email));
assert.ok(u, `لا يوجد حساب بهذا البريد: ${email}`);

// بلا حروف تتشابه (O و 0 و l و 1 و I) حتى يمكن كتابتها باليد
const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const password = Array.from({ length: 12 }, () => abc[randomInt(abc.length)]).join('');
const ctx = await auth.$context;
await ctx.internalAdapter.updatePassword(u.id, await ctx.password.hash(password));
assert.ok((await auth.api.signInEmail({ body: { email, password } })).user, 'تعذّر الدخول بالكلمة الجديدة');

appendFileSync('data/accounts.txt', `# ${process.env.DATABASE_URL?.startsWith('libsql') ? 'القاعدة المنشورة' : 'النسخة المحلية'} — كلمة مرور جديدة ${new Date().toISOString().slice(0, 10)}\n${found[0].name}\n  الدخول: ${email}\n  كلمة المرور: ${password}\n\n`);
console.log(`تغيّرت كلمة مرور ${found[0].name}. تجدها في آخر data/accounts.txt`);
process.exit(0);
