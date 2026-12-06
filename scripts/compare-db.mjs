// يقارن ملفي SQLite جدولاً بجدول (عدد الصفوف + بصمة المحتوى) ويطبع الفروقات فقط:  node scripts/compare-db.mjs <قبل.db> <بعد.db>
import { createHash } from 'node:crypto';
import { createClient } from '@libsql/client';
const [,, a, b] = process.argv;
if (!a || !b) { console.error('اكتب ملفين'); process.exit(2); }
const norm = (v) => (v instanceof ArrayBuffer ? `b64:${Buffer.from(v).toString('base64')}` : typeof v === 'bigint' ? `n:${v}` : v);
const dump = async (f) => {
  const c = createClient({ url: `file:${f}` });
  const tabs = (await c.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%' and substr(name,1,1) <> '_' order by name")).rows.map((r) => r.name);
  const out = {};
  for (const t of tabs) {
    const rows = (await c.execute(`select * from "${t}"`)).rows.map((r) => JSON.stringify(Object.values(r).map(norm)));
    out[t] = { n: rows.length, h: createHash('sha256').update(rows.sort().join('|')).digest('hex'), rows: new Set(rows) };
  }
  return out;
};
const A = await dump(a), B = await dump(b);
let diffs = 0;
for (const t of new Set([...Object.keys(A), ...Object.keys(B)])) {
  if (!A[t] || !B[t]) { diffs++; console.log(`  ${t}: ${A[t] ? 'حُذف' : 'أُضيف'} جدول`); continue; }
  if (A[t].h === B[t].h) continue;
  const removed = [...A[t].rows].filter((r) => !B[t].rows.has(r)).length, added = [...B[t].rows].filter((r) => !A[t].rows.has(r)).length;
  diffs++; console.log(`  ${t}: ${A[t].n} → ${B[t].n} صف (صفوف تغيّرت/حُذفت: ${removed}، جديدة/معدّلة: ${added})`);
}
console.log(diffs ? `الفروقات في ${diffs} جدول` : `لا فروقات في أي جدول (${Object.keys(A).length} جدولاً)`);
process.exit(0);
