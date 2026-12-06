// إضافة حسابات الفريق والأدمن لقاعدة الموقع المنشور:  node scripts/publish-accounts.js
// يسأل عن رابط القاعدة والتوكن (التوكن لا يظهر على الشاشة ولا يُحفظ في أي ملف) ثم يشغّل team-accounts.js
import { createInterface } from 'node:readline';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let hidden = false;
rl._writeToOutput = (s) => { if (!hidden) process.stdout.write(s); };
const lines = rl[Symbol.asyncIterator]();
async function ask(label, secret) {
  rl.setPrompt(label); // وإلا يمسح readline السؤال ويكتب «>» مكانه (مثلاً عند تغيير حجم الطرفية)
  rl.prompt();
  hidden = secret;
  const { value } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return (value ?? '').trim().replace(/^["']|["']$/g, '');
}

const url = await ask('1) الصق DATABASE_URL ثم اضغط Enter: ', false);
if (!url.startsWith('libsql://')) { console.error('الرابط يجب أن يبدأ بـ libsql://  (لم يتغير شيء)'); process.exit(1); }
// نحذف أي رموز خفية دخلت مع اللصق. التوكن ثلاثة أجزاء بينها نقطتان ويبدأ بـ eyJ
const token = (await ask('2) الصق DATABASE_AUTH_TOKEN مرة واحدة ثم اضغط Enter (لن يظهر): ', true)).replace(/[^\w.-]/g, '');
rl.close();
if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) {
  console.error(`التوكن غير صحيح (وصل بطول ${token.length}). انسخه بزر النسخ في Render والصقه مرة واحدة. (لم يتغير شيء)`);
  process.exit(1);
}
const { createClient } = await import('@libsql/client');
try {
  await createClient({ url, authToken: token }).execute('select 1');
} catch (e) {
  console.error(`القاعدة رفضت الاتصال (${e.cause?.status ?? e.cause?.code ?? e.cause?.message ?? e.code ?? e.message}). تأكد من نسخ القيمتين من Render. (لم يتغير شيء)`);
  process.exit(1);
}
console.log('تم الاتصال بالقاعدة، جارٍ التنفيذ…');

Object.assign(process.env, { DATABASE_URL: url, DATABASE_AUTH_TOKEN: token });
// backup: نسخة احتياطية كاملة (قراءة فقط). demo: تبديل كلمات الحسابات التجريبية (rotate-demo.js). مع اسم عضو: كلمة مرور جديدة له. بدونه: إنشاء حسابات الفريق
await import(process.argv[2] === 'backup' ? './backup-remote.js' : process.argv[2] === 'demo' ? './rotate-demo.js' : process.argv[2] ? './reset-password.js' : './team-accounts.js');
