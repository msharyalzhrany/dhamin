// حالة اتصال الطرف داخل المحادثة: online (يحدّث الآن) | away (انقطع تحديثه) | left (غادر).
// shortcut: في ذاكرة السيرفر، تصفّر عند إعادة التشغيل وتعود مع أول تحديث؛ عند تشغيل أكثر من نسخة سيرفر تُنقل لقاعدة البيانات.
const seen = new Map(); // "conv:user" → آخر تحديث بالملّي ثانية

export const ONLINE_MS = 10_000; // الواجهة تحدّث كل 3 ثوانٍ
export const AWAY_MS = 90_000;

export const touch = (conv, userId, now = Date.now()) => { seen.set(`${conv}:${userId}`, now); };
export const leave = (conv, userId) => { seen.delete(`${conv}:${userId}`); };
export function stateOf(conv, userId, now = Date.now()) {
  const age = now - (seen.get(`${conv}:${userId}`) ?? -Infinity);
  return age < ONLINE_MS ? 'online' : age < AWAY_MS ? 'away' : 'left';
}
