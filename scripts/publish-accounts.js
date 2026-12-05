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
const token = await ask('2) الصق DATABASE_AUTH_TOKEN ثم اضغط Enter (لن يظهر): ', true);
if (token.length < 20) { console.error('التوكن ناقص (لم يتغير شيء)'); process.exit(1); }
rl.close();

Object.assign(process.env, { DATABASE_URL: url, DATABASE_AUTH_TOKEN: token });
await import('./team-accounts.js');
