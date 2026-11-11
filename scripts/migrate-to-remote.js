// ينقل قاعدة البيانات المحلية (data/dhamin.db) إلى قاعدة Turso (أو أي قاعدة libSQL).
// الاستخدام (من مجلد المشروع، بعد إنشاء قاعدة في Turso):
//   $env:TARGET_DATABASE_URL="libsql://اسم-قاعدتك.turso.io"
//   $env:TARGET_DATABASE_AUTH_TOKEN="التوكن"
//   npm run db:migrate-remote
// يطبّق الجداول أولاً، ثم ينسخ الصفوف. لا ينسخ جدول الجلسات، ويتجاوز أي جدول فيه بيانات مسبقاً.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { createClient } from '@libsql/client';

const url = process.env.TARGET_DATABASE_URL;
const authToken = process.env.TARGET_DATABASE_AUTH_TOKEN || undefined;
const SOURCE = process.env.SOURCE_DATABASE_URL ?? 'file:./data/dhamin.db';
const SKIP = new Set(['session']);

if (!url || url === SOURCE) {
  console.log('اضبط TARGET_DATABASE_URL (وTARGET_DATABASE_AUTH_TOKEN لقاعدة Turso) ثم أعد التشغيل.');
  process.exit(1);
}

console.log('1) تطبيق الجداول على القاعدة الهدف...');
const push = spawnSync('npx', ['drizzle-kit', 'push', '--force'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, DATABASE_URL: url, DATABASE_AUTH_TOKEN: authToken ?? '' },
});
if (push.status !== 0) { console.error('فشل تطبيق الجداول'); process.exit(1); }

const src = createClient({ url: SOURCE });
const dst = createClient({ url, authToken });

const names = (await src.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%' and name not like '\\_\\_drizzle%' escape '\\'")).rows.map((r) => r.name);
const deps = {};
for (const t of names) {
  const fk = (await src.execute(`pragma foreign_key_list("${t}")`)).rows;
  deps[t] = [...new Set(fk.map((r) => r.table).filter((x) => x !== t && names.includes(x)))];
}
// ترتيب الجداول: الأب قبل الابن
const order = [];
const seen = new Set();
const visit = (t) => { if (seen.has(t)) return; seen.add(t); deps[t].forEach(visit); order.push(t); };
names.forEach(visit);

console.log('2) نسخ البيانات...');
let total = 0;
for (const t of order) {
  if (SKIP.has(t)) { console.log(`- ${t}: تخطّي`); continue; }
  const have = Number((await dst.execute(`select count(*) n from "${t}"`)).rows[0].n);
  if (have > 0) { console.log(`- ${t}: فيه ${have} صف مسبقاً، تخطّي`); continue; }
  const rows = (await src.execute(`select * from "${t}"`)).rows;
  if (!rows.length) { console.log(`- ${t}: فارغ`); continue; }
  const cols = Object.keys(rows[0]).filter((k) => Number.isNaN(Number(k)));
  const sql = `insert into "${t}" (${cols.map((c) => `"${c}"`).join(',')}) values (${cols.map(() => '?').join(',')})`;
  for (let i = 0; i < rows.length; i += 80) {
    await dst.batch(rows.slice(i, i + 80).map((r) => ({ sql, args: cols.map((c) => r[c]) })), 'write');
  }
  total += rows.length;
  console.log(`- ${t}: ${rows.length}`);
}
console.log(`انتهى النسخ: ${total} صف.`);
process.exit(0);
