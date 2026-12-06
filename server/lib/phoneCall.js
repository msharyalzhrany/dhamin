// مكالمة تأكيد حقيقية عبر Twilio. تعمل فقط إذا ضُبطت TWILIO_ACCOUNT_SID و TWILIO_AUTH_TOKEN و TWILIO_FROM
// وكان للموقع عنوان https عام (يستقبل ضغطة المفتاح). وإلا تبقى المكالمة محاكاة داخل الموقع.
// shortcut: المكالمات في الذاكرة (سيرفر واحد)، تنقل للقاعدة إن صار أكثر من سيرفر
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { ApiError } from './http.js';

const TTL = 5 * 60_000;
const calls = new Map(); // id → { userId, dealId, step, status: calling|confirmed|cancelled|failed, expires }

function config() {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env;
  const base = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || process.env.BETTER_AUTH_URL || '').replace(/\/$/, '');
  return sid && token && from && base.startsWith('https://') ? { sid, token, from, base } : null;
}
// TWILIO_ONLY_TO (اختياري): أرقام مفصولة بفاصلة تصلها مكالمة حقيقية، وغيرها يبقى على المحاكاة (للحساب التجريبي)
const tail = (n) => String(n ?? '').replace(/\D/g, '').slice(-9);
export function realCalls(phone) {
  const only = (process.env.TWILIO_ONLY_TO ?? '').split(',').map(tail).filter(Boolean);
  return !!config() && (!only.length || only.includes(tail(phone)));
}

const xml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const say = (s) => `<Say language="arb" voice="Polly.Zeina">${xml(s)}</Say>`;
const doc = (body) => `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`;

const live = (c) => c && c.expires > Date.now();

export async function startCall({ userId, phone, dealId, step, ask }) {
  const cfg = config();
  if (!realCalls(phone)) throw new ApiError(409, 'CALLS_OFF', 'الاتصال الحقيقي غير مفعّل');
  for (const [id, c] of calls) {
    if (!live(c)) calls.delete(id);
    else if (c.userId === userId && c.status === 'calling') return id; // مكالمة واحدة لكل مستخدم في الوقت نفسه
  }
  const id = randomUUID();
  const url = `${cfg.base}/api/calls/${id}`;
  const key = randomUUID(); // سر في رابط الضغطة: وسيط Twilio في الحساب التجريبي لا يوقّع الطلبات، ولا يراه المتصل من المتصفح
  const prompt = say(`معك ضامن. ${ask} للتأكيد اضغط الرقم واحد، وللإلغاء اضغط الرقم اثنين.`);
  const twiml = doc(`<Gather numDigits="1" timeout="8" method="POST" action="${url}?k=${key}">${prompt}${prompt}</Gather><Redirect method="POST">${url}?k=${key}</Redirect>`);
  calls.set(id, { userId, dealId, step, twiml, key, status: 'calling', expires: Date.now() + TTL });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.sid}/Calls.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64')}` },
    // الحساب التجريبي يقبل نص المكالمة من رابط (Url) لا مضمّناً (Twiml)
    body: new URLSearchParams({ To: phone, From: cfg.from, Url: url, StatusCallback: url }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) {
    calls.delete(id);
    const err = (await res?.json().catch(() => null)) ?? {};
    // رسالة Twilio تشرح السبب، ونخفي منها أرقام الجوال
    console.error('تعذّر بدء مكالمة Twilio:', res ? `${res.status} ${err.code ?? ''} ${String(err.message ?? '').replace(/\+?\d{7,}/g, '***')}` : 'لا اتصال');
    throw new ApiError(502, 'CALL_FAILED', 'تعذّر الاتصال بجوالك الآن. حاول بعد قليل.');
  }
  return id;
}

// توقيع Twilio: HMAC-SHA1 على الرابط متبوعاً بكل حقل (مرتّبة) اسمه ثم قيمته
export function twilioSignature(token, url, params) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  return createHmac('sha1', token).update(data, 'utf8').digest('base64');
}

// طلبات Twilio: أول طلب يأخذ نص المكالمة، ثم ضغطة المفتاح أو انتهاء المكالمة. يعيد TwiML
// search: ما أضافه Twilio لرابطنا (في الحساب التجريبي يمر الطلب عبر وسيط يضيف متغيرات)، والتوقيع يغطي الرابط كما طُلب
export function handleWebhook(id, params, signature, search = '', via = '') {
  const cfg = config();
  const got = Buffer.from(signature ?? '');
  const ok = cfg && [search, ''].some((q) => {
    const want = Buffer.from(twilioSignature(cfg.token, `${cfg.base}/api/calls/${id}${q}`, params));
    return want.length === got.length && timingSafeEqual(want, got);
  });
  const ended = ['completed', 'busy', 'failed', 'no-answer', 'canceled'].includes(params.CallStatus);
  const fetchScript = !params.Digits && !ended; // طلب نص المكالمة
  const k = Buffer.from(new URLSearchParams(search).get('k') ?? '');
  const key = Buffer.from(calls.get(id)?.key ?? '');
  const keyOk = key.length > 0 && k.length === key.length && timingSafeEqual(k, key);
  if (!ok && !keyOk) {
    console.error('توقيع Twilio غير صالح:', fetchScript ? 'طلب نص المكالمة' : 'ضغطة/حالة', '· الحقول:', Object.keys(params).join(','), '·', via);
    // الحساب التجريبي يطلب نص المكالمة بتوقيع لا نستطيع مطابقته. النص لا يغيّر شيئاً (والرقم سري)، أما التأكيد فلا يُقبل إلا بتوقيع صحيح أو بالسر الذي في رابط الضغطة
    if (!fetchScript) throw new ApiError(403, 'FORBIDDEN', 'توقيع غير صالح');
  }
  const c = calls.get(id);
  if (!live(c) || c.status !== 'calling') return doc('');
  if (fetchScript && !c.played) { c.played = true; return c.twiml; }
  c.status = params.Digits === '1' ? 'confirmed' : params.Digits === '2' ? 'cancelled' : 'failed';
  return doc(say(c.status === 'confirmed' ? 'تم التأكيد. شكراً لك.' : 'لم يتم التأكيد. مع السلامة.') + '<Hangup/>');
}

export function callStatus(id, userId) {
  const c = calls.get(id);
  return live(c) && c.userId === userId ? c.status : null;
}

// تأكيد مكالمة يُستخدم مرة واحدة، ولنفس المستخدم والصفقة والخطوة
export function useConfirmedCall(id, userId, dealId, step) {
  const c = calls.get(id);
  if (!live(c) || c.status !== 'confirmed' || c.userId !== userId || c.dealId !== dealId || c.step !== step) return false;
  calls.delete(id);
  return true;
}
