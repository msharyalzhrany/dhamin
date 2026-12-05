// ===================================================================
// عميل الـ API — كل طلبات الواجهة إلى الباك اند تمر من هنا.
//   api('/properties?district=al-rawdah')            ← GET
//   api('/properties', { method:'POST', body:{...} }) ← POST (JSON)
// الجلسة تُرسل تلقائياً (كوكي Better Auth) لأن الواجهة والسيرفر على نفس الأصل.
// ===================================================================
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ساعة جهاز الزائر قد تكون خاطئة، فنحسب العدّادات على ساعة السيرفر (ترويسة Date)
let clockSkew = 0;
export const serverNow = () => Date.now() + clockSkew;

type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    credentials: 'same-origin',
    signal: opts.signal,
    headers: opts.body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? (isForm ? (opts.body as FormData) : JSON.stringify(opts.body)) : undefined,
  });
  const sent = Date.parse(res.headers.get('date') ?? '');
  if (sent) clockSkew = Math.abs(sent - Date.now()) > 5000 ? sent - Date.now() : 0; // دقة الترويسة ثانية واحدة
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.code ?? 'ERROR', e?.message ?? 'حدث خطأ غير متوقع');
  }
  return data as T;
}

// رسالة الخطأ بلغة المستخدم (السيرفر يرسل عربي؛ للإنجليزي نترجم الأكواد الشائعة)
const EN: Record<string, string> = {
  UNAUTHENTICATED: 'Please sign in first.',
  FORBIDDEN: 'You are not allowed to do this.',
  NOT_FOUND: 'Not found.',
  VALIDATION: 'Some fields are invalid — please check the form.',
  LIMIT_REACHED: 'You reached the active listings limit. Close a listing first.',
  DEAL_LIMIT: 'You reached the active deals limit.',
  DEAL_EXISTS: 'There is already an open deal in this conversation.',
  ALREADY_SOLD: 'This property was sold through a completed deal and cannot be relisted.',
  EXCUSE_PENDING: 'Your request is sent. Waiting for the other party to explain.',
  CALL_REQUIRED: 'Answer the confirmation call and press 1.',
  CALL_FAILED: 'We could not call your phone. Try again shortly.',
  CALLS_OFF: 'Real calls are not enabled.',
  PHONE_REQUIRED: 'Add your mobile number in your profile to receive the confirmation call.',
  ALREADY_REPORTED: 'Your earlier report is still being reviewed.',
  ADMIN_MANAGES_ONLY: 'The admin account only manages the platform.',
  DUE_NOT_REACHED: 'The deadline has not passed yet.',
  PROPERTY_UNAVAILABLE: 'This property is no longer available.',
  BAD_STATE: 'This action is not available in the current deal status.',
  NAME_MISMATCH: 'The signature must match your account name.',
  ALREADY_SIGNED: 'You already signed this contract.',
  USE_TICKET: 'After the transfer, please open a support ticket instead.',
  ALREADY_REVIEWED: 'You already reviewed this deal.',
  OWN_PROPERTY: 'This is your own property.',
  CHECKS_INCOMPLETE: 'Complete all three confirmations before approving.',
  LICENSE_EXPIRED: 'Your FAL license has expired. Renew it, then apply again.',
  ALREADY_APPLIED: 'You have already applied.',
  UNAVAILABLE: 'This advisor is not available right now.',
  TOO_MANY: 'You have 3 requests waiting. Wait for a reply or cancel one.',
  NOT_ADVISOR: 'This option is for approved advisors.',
  SELF: 'You cannot request a session with yourself.',
  BAD_FILE: 'Unsupported file. Use JPG, PNG or WebP.',
  TOO_LARGE: 'File is too large (max 5MB).',
  RATE_LIMIT: 'Too many requests. Please wait a moment.',
  FORBIDDEN_ORIGIN: 'Request blocked for security reasons.',
  SERVER_ERROR: 'Unexpected server error.',
  NOT_SUPPORTED_YET: 'Listings are available to individual accounts.',
};
export function errText(e: unknown, lang: 'ar' | 'en'): string {
  if (e instanceof ApiError) {
    if (lang === 'ar') return e.message;
    return EN[e.code] ?? e.message;
  }
  return lang === 'ar' ? 'تعذّر الاتصال بالخادم' : 'Could not reach the server';
}
