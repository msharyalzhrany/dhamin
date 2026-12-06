// يفحص توكن Turso الجديد دون عرضه ودون أي كتابة:  node scripts/inspect-token.mjs <libsql://...>
// يسألك عن التوكن بإدخال مخفي، ثم يطبع: الصلاحية (rw/ro) وتاريخ الانتهاء والأيام المتبقية، ويختبر `select 1` للقراءة فقط.
// لا يطبع التوكن ولا يحفظه. يفك أجزاء JWT غير السرية (claims) فقط.
import { createInterface } from 'node:readline';
import { createClient } from '@libsql/client';

const url = process.argv[2];
if (!url?.startsWith('libsql://')) { console.error('اكتب رابط القاعدة (libsql://…) كوسيط'); process.exit(1); }

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let hidden = false;
rl._writeToOutput = (s) => { if (!hidden) process.stdout.write(s); };
rl.setPrompt('الصق التوكن الجديد ثم Enter (لن يظهر): ');
rl.prompt();
hidden = true;
const token = await new Promise((res) => rl.once('line', res));
process.stdout.write('\n');
rl.close();

const clean = token.trim().replace(/^["']|["']$/g, '').replace(/[^\w.-]/g, '');
const parts = clean.split('.');
if (parts.length !== 3 || !clean.startsWith('eyJ')) { console.error('الشكل غير صحيح: التوكن ثلاثة أجزاء تبدأ بـ eyJ'); process.exit(1); }
let claims;
try { claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { console.error('تعذّر قراءة محتوى التوكن'); process.exit(1); }

const safe = Object.fromEntries(Object.entries(claims).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)));
console.log('الحقول (claims) الموجودة:', Object.keys(claims).join(', '));
if ('a' in claims) console.log(`الصلاحية: ${claims.a === 'rw' ? 'قراءة وكتابة (rw)' : claims.a === 'ro' ? 'قراءة فقط (ro)' : claims.a}`);
else console.log('الصلاحية: لا حقل «a» في التوكن، تحقق منها من إعدادات Turso عند الإنشاء');
if (typeof claims.iat === 'number') console.log(`أُصدر: ${new Date(claims.iat * 1000).toISOString()}`);
if (typeof claims.exp === 'number') {
  const days = (claims.exp * 1000 - Date.now()) / 86_400_000;
  console.log(`ينتهي: ${new Date(claims.exp * 1000).toISOString()}  (متبقي ${days.toFixed(1)} يوماً)`);
  console.log(days >= 175 && days <= 181 ? 'OK   المدة قريبة من 180 يوماً' : `تنبيه: المدة ليست 180 يوماً تقريباً`);
} else console.log('تنبيه: لا تاريخ انتهاء، التوكن لا ينتهي أبداً');
void safe;

try {
  const c = createClient({ url, authToken: clean });
  await c.execute('select 1');
  console.log('OK   الاتصال بالقاعدة وقراءة select 1 نجحا بهذا التوكن');
  c.close?.();
} catch (e) { console.error(`FAIL الاتصال: ${e.cause?.status ?? e.cause?.message ?? e.message}`); process.exit(1); }
process.exit(0);
