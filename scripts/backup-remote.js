// نسخة احتياطية كاملة لقاعدة Turso إلى ملف SQLite محلي + تحقق + اختبار استعادة على ملف مؤقت.
//   node scripts/publish-accounts.js backup        (يسأل عن رابط القاعدة والتوكن)
// القراءة فقط من القاعدة المنشورة: لا كتابة فيها إطلاقاً. الملف الناتج في data/backups/ (خارج git) وفيه بيانات حساسة.
// ملاحظة: يغطي قاعدة البيانات فقط، لا الصور المرفوعة على قرص Render.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
assert.ok(process.env.DATABASE_URL, 'DATABASE_URL غير مضبوط: شغّله عبر publish-accounts.js backup');
const src = createClient({ url: process.env.DATABASE_URL, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
// حاجز قراءة فقط على القاعدة المنشورة: أي شيء غير SELECT يُرفض قبل خروجه، والمعاملات والدُفعات ممنوعة كلياً
const sent = { select: 0, blocked: 0 };
const sqlOf = (s) => (typeof s === 'string' ? s : s?.sql ?? '');
const realExecute = src.execute.bind(src);
src.execute = async (stmt, ...rest) => {
  if (!/^\s*select\s/i.test(sqlOf(stmt))) { sent.blocked++; throw new Error(`مرفوض: السكربت للقراءة فقط (${sqlOf(stmt).slice(0, 30)})`); }
  sent.select++;
  return realExecute(stmt, ...rest);
};
for (const m of ['batch', 'transaction', 'executeMultiple', 'migrate']) src[m] = async () => { sent.blocked++; throw new Error(`مرفوض: ${m} ممنوع على القاعدة المنشورة`); };

const q = (id) => `"${id.replace(/"/g, '""')}"`;
const norm = (v) => (v instanceof ArrayBuffer ? `b64:${Buffer.from(v).toString('base64')}` : typeof v === 'bigint' ? `n:${v}` : v);
const rowsOf = async (db, table) => (await db.execute(`select * from ${q(table)}`)).rows.map((r) => Object.values(r).map(norm));
const digest = (rows) => createHash('sha256').update(JSON.stringify(rows.map((r) => JSON.stringify(r)).sort())).digest('hex');

// الجداول والفهارس (بلا جداول النظام)
const schema = async (db) => (await db.execute(
  "select type, name, tbl_name, sql from sqlite_master where sql is not null and name not like 'sqlite_%' and name not like '_litestream%' and name not like 'libsql_%' and name not like '%_fts%' order by case type when 'table' then 0 else 1 end, name")).rows;

// ينسخ كل الجداول من from إلى to (to فارغ) ويرجع {table: {count, hash}} للمصدر
async function copyAll(from, to) {
  const objs = await schema(from);
  await to.execute('pragma foreign_keys = off');
  for (const o of objs) await to.execute(o.sql);
  const stats = {};
  for (const t of objs.filter((o) => o.type === 'table').map((o) => o.name)) {
    const res = await from.execute(`select * from ${q(t)}`);
    const cols = res.columns;
    for (let i = 0; i < res.rows.length; i += 200) {
      await to.batch(res.rows.slice(i, i + 200).map((r) => ({
        sql: `insert into ${q(t)} (${cols.map(q).join(',')}) values (${cols.map(() => '?').join(',')})`,
        args: cols.map((_, k) => r[k]),
      })), 'write');
    }
    const rows = res.rows.map((r) => Object.values(r).map(norm));
    stats[t] = { count: rows.length, hash: digest(rows) };
  }
  return stats;
}

async function compare(label, stats, db) {
  let bad = 0;
  for (const [t, s] of Object.entries(stats)) {
    const rows = await rowsOf(db, t);
    const ok = rows.length === s.count && digest(rows) === s.hash;
    if (!ok) { bad++; console.log(`  FAIL ${label}: ${t} (المصدر ${s.count} صف، الناتج ${rows.length})`); }
  }
  const integrity = (await db.execute('pragma integrity_check')).rows[0]?.[0];
  console.log(`  ${bad === 0 && integrity === 'ok' ? 'OK  ' : 'FAIL'} ${label}: ${Object.keys(stats).length} جدول، ${Object.values(stats).reduce((a, s) => a + s.count, 0)} صف، integrity_check=${integrity}`);
  return bad === 0 && integrity === 'ok';
}

mkdirSync('data/backups', { recursive: true });
const file = `data/backups/turso-full-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
let ok = false;
try {
  console.log('1) نسخ القاعدة المنشورة (قراءة فقط)…');
  const dst = createClient({ url: `file:${file}` });
  const stats = await copyAll(src, dst);
  for (const [t, s] of Object.entries(stats)) console.log(`   ${t.padEnd(28)} ${s.count}`);
  dst.close();

  console.log('2) التحقق من الملف: عدّ الصفوف وبصمة المحتوى وسلامة SQLite (قراءة جديدة من الملف)');
  const back = createClient({ url: `file:${file}` });
  const ok1 = await compare('النسخة مقابل المصدر', stats, back);

  console.log('3) اختبار الاستعادة: نسخ النسخة إلى قاعدة جديدة فارغة (في الذاكرة) ومقارنتها');
  const re = createClient({ url: ':memory:' });
  await copyAll(back, re);
  const ok2 = await compare('الاستعادة التجريبية', stats, re);
  re.close(); back.close();

  // 4) قراءة مباشرة جديدة من القاعدة المنشورة ومقارنتها بما نُسخ (الموقع حي: جداول الجلسات والمشاهدات تتغير طبيعياً)
  console.log('4) مقارنة النسخة بقراءة مباشرة جديدة من القاعدة المنشورة');
  const VOLATILE = new Set(['session', 'property_views', 'verification', 'alerts']);
  let hard = 0, soft = 0;
  for (const [t, s] of Object.entries(stats)) {
    const rows = await rowsOf(src, t);
    if (rows.length === s.count && digest(rows) === s.hash) continue;
    if (VOLATILE.has(t)) { soft++; console.log(`   فرق متوقع (جدول نشط): ${t}  نسخة ${s.count} ← الآن ${rows.length}`); }
    else { hard++; console.log(`   فرق غير متوقع: ${t}  نسخة ${s.count} ← الآن ${rows.length}`); }
  }
  console.log(`  ${hard === 0 ? 'OK  ' : 'WARN'} القراءة المباشرة: ${hard === 0 ? 'كل الجداول غير النشطة مطابقة' : `${hard} جدول غير نشط تغيّر أثناء النسخ (نشاط مستخدمين؟) فأعد النسخ إن كان الفرق مهماً`}${soft ? ` (${soft} جدول نشط تغيّر)` : ''}`);
  console.log(`  استعلامات أُرسلت للقاعدة المنشورة: SELECT=${sent.select}، ممنوعة=${sent.blocked} (لا كتابة)`);
  ok = ok1 && ok2 && sent.blocked === 0;
  console.log(ok ? `\nالنسخة سليمة وقابلة للاستعادة: ${file} (${(statSync(file).size / 1024).toFixed(0)} KB)` : '\nفشل التحقق: لا تعتمد على هذه النسخة');
} finally {}
process.exit(ok ? 0 : 1);
