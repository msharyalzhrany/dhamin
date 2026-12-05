// مكالمة التأكيد على جوال صاحب الحساب: حقيقية إن كان السيرفر مفعّلاً لها (me.realCalls)، وإلا محاكاة داخل الموقع (رنين ← رد ← «اضغط 1»).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, PhoneOff, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Modal, Spinner } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { api, errText } from '@/lib/api';
import { cn } from '@/lib/utils';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

type Proof = { callKey: string } | { callId: string };
type Props = { open: boolean; onClose: () => void; ask: string; busy: boolean; error?: string; dealId: string; step: 'transfer' | 'receipt'; onConfirm: (proof: Proof) => void };

export function ConfirmCall(props: Props) {
  const { t } = usePrefs();
  const { me } = useAuth();
  return (
    <Modal open={props.open} onClose={props.onClose} title={t('مكالمة التأكيد', 'Confirmation call')} className="max-w-sm">
      {me?.realCalls && me.user.phone ? <RealCall {...props} /> : <Call {...props} />}
    </Modal>
  );
}

// مكوّن داخلي حتى تبدأ المكالمة من جديد مع كل فتح
function Call({ onClose, ask, busy, error, onConfirm }: Props) {
  const { t, lang } = usePrefs();
  const { me } = useAuth();
  const phone = me?.user.phone;
  const [answered, setAnswered] = useState(false);
  const [hint, setHint] = useState('');
  const [secs, setSecs] = useState(0);
  const prompt = `${t('معك ضامن.', 'This is Dhamin.')} ${ask} ${t('للتأكيد اضغط على الرقم 1، وللإلغاء اضغط 2.', 'Press 1 to confirm, or 2 to cancel.')}`;

  // قراءة صوتية من المتصفح إن توفرت؛ النص ظاهر دائماً
  const say = () => {
    const tts = window.speechSynthesis;
    if (!tts) return;
    tts.cancel();
    const u = new SpeechSynthesisUtterance(prompt);
    u.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    tts.speak(u);
  };
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => {
    if (!answered) return;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [answered]);

  const press = (k: string) => {
    if (busy) return;
    window.speechSynthesis?.cancel();
    if (k === '1') { setHint(''); onConfirm({ callKey: '1' }); }
    else if (k === '2') onClose();
    else setHint(t('للتأكيد اضغط 1، وللإلغاء اضغط 2.', 'Press 1 to confirm, or 2 to cancel.'));
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    if (!answered) return;
    const fn = (e: KeyboardEvent) => { if (KEYS.includes(e.key) && !e.repeat) pressRef.current(e.key); };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [answered]);

  if (!phone) return (
    <div className="space-y-3 text-center">
      <p className="leading-relaxed">{t('لاستقبال مكالمة التأكيد أضف رقم جوالك أولاً.', 'Add your mobile number to receive the confirmation call.')}</p>
      <Link to="/app/profile" className="font-semibold text-brand-text underline underline-offset-4">{t('افتح ملفي الشخصي', 'Open my profile')}</Link>
    </div>
  );

  return (
    <div className="rounded-3xl bg-deep p-4 text-center text-white">
      <p className="text-sm text-white/70">{answered ? t('المكالمة جارية', 'Call in progress') : t('مكالمة واردة من ضامن', 'Incoming call from Dhamin')}</p>
      <p className="num mt-1 text-2xl font-bold" dir="ltr">{phone}</p>
      {answered && <p className="num mt-0.5 text-sm text-white/70" dir="ltr">{String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}</p>}

      {!answered ? (
        <>
          <motion.div aria-hidden className="mx-auto my-7 grid size-24 place-items-center rounded-full bg-white/10" animate={{ boxShadow: ['0 0 0 0 rgba(255,255,255,.35)', '0 0 0 26px rgba(255,255,255,0)'] }} transition={{ duration: 1.3, repeat: Infinity }}>
            <Phone className="size-10" />
          </motion.div>
          <div className="flex justify-center gap-12">
            <CallButton color="bg-red-600" label={t('رفض', 'Decline')} onClick={onClose}><PhoneOff className="size-7" /></CallButton>
            <CallButton color="bg-emerald-600" label={t('رد', 'Answer')} onClick={() => { setAnswered(true); say(); }}><Phone className="size-7" /></CallButton>
          </div>
        </>
      ) : (
        <>
          <p aria-live="polite" className="mt-4 rounded-2xl bg-white/10 p-3 text-sm leading-relaxed">{prompt}</p>
          <button type="button" onClick={say} className="mt-2 inline-flex items-center gap-1.5 text-xs text-white/70 underline underline-offset-4"><Volume2 className="size-3.5" />{t('أعد السماع', 'Play again')}</button>
          {(error || hint) && <p role="alert" className="mt-2 text-sm font-semibold text-amber-300">{error || hint}</p>}
          <div className="mx-auto mt-2 grid max-w-48 grid-cols-3 gap-2" dir="ltr">
            {KEYS.map((k) => (
              <button key={k} type="button" disabled={busy} onClick={() => press(k)}
                className={cn('num grid h-12 place-items-center rounded-full text-xl font-semibold transition active:scale-95 disabled:opacity-50', k === '1' ? 'bg-emerald-600 ring-4 ring-emerald-400/40' : 'bg-white/10 hover:bg-white/20')}>
                {k === '1' && busy ? <Spinner className="size-6" /> : k}
              </button>
            ))}
          </div>
          <div className="mt-3 flex justify-center"><CallButton color="bg-red-600" label={t('إنهاء', 'End')} onClick={onClose}><PhoneOff className="size-7" /></CallButton></div>
        </>
      )}
      <p className="mt-3 text-xs text-white/60">{t('مشروع أكاديمي: المكالمة تظهر داخل الموقع ولا يُجرى اتصال حقيقي.', 'Academic project: the call happens inside the site, no real call is placed.')}</p>
    </div>
  );
}

// مكالمة حقيقية: نطلبها من السيرفر ثم نسأل عن حالتها حتى يضغط المستخدم رقماً في جواله
function RealCall({ onClose, ask, busy, error, dealId, step, onConfirm }: Props) {
  const { t, lang } = usePrefs();
  const { me } = useAuth();
  const [callId, setCallId] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'starting' | 'calling' | 'confirmed' | 'cancelled' | 'failed'>('idle');
  const [problem, setProblem] = useState('');
  const confirm = useRef(onConfirm);
  confirm.current = onConfirm;

  async function start() {
    setState('starting'); setProblem('');
    try {
      const r = await api<{ id: string }>('/calls', { method: 'POST', body: { dealId, step } });
      setCallId(r.id); setState('calling');
    } catch (e) { setProblem(errText(e, lang)); setState('idle'); }
  }
  useEffect(() => {
    if (state !== 'calling' || !callId) return;
    let done = false;
    const id = setInterval(() => {
      api<{ status: 'calling' | 'confirmed' | 'cancelled' | 'failed' }>(`/calls/${callId}`).then((r) => {
        if (done || r.status === 'calling') return;
        done = true; setState(r.status);
        if (r.status === 'confirmed') confirm.current({ callId });
      }).catch((e) => { setProblem(errText(e, lang)); setState('idle'); });
    }, 2000);
    return () => { done = true; clearInterval(id); };
  }, [state, callId, lang]);

  const waiting = state === 'starting' || state === 'calling';
  const message = {
    idle: ask, starting: t('نطلب المكالمة…', 'Requesting the call…'),
    calling: t('جوالك يرن الآن. رد واضغط 1 للتأكيد أو 2 للإلغاء.', 'Your phone is ringing. Answer and press 1 to confirm or 2 to cancel.'),
    confirmed: t('وصلنا تأكيدك بالمكالمة.', 'Your confirmation was received.'),
    cancelled: t('ألغيت العملية من المكالمة.', 'You cancelled on the call.'),
    failed: t('لم يصلنا تأكيد من المكالمة.', 'We did not get a confirmation.'),
  }[state];

  return (
    <div className="rounded-3xl bg-deep p-5 text-center text-white">
      <p className="text-sm text-white/70">{t('نتصل على جوالك المسجّل', 'We call your registered mobile')}</p>
      <p className="num mt-1 text-2xl font-bold" dir="ltr">{me?.user.phone}</p>
      <motion.div aria-hidden className="mx-auto my-6 grid size-24 place-items-center rounded-full bg-white/10" animate={waiting ? { boxShadow: ['0 0 0 0 rgba(255,255,255,.35)', '0 0 0 26px rgba(255,255,255,0)'] } : { boxShadow: '0 0 0 0 rgba(255,255,255,0)' }} transition={waiting ? { duration: 1.3, repeat: Infinity } : { duration: 0.2 }}>
        <Phone className="size-10" />
      </motion.div>
      <p aria-live="polite" className="rounded-2xl bg-white/10 p-3 text-sm leading-relaxed">{message}</p>
      {(problem || error) && <p role="alert" className="mt-2 text-sm font-semibold text-amber-300">{problem || error}</p>}
      <div className="mt-4 flex justify-center gap-12">
        <CallButton color="bg-red-600" label={t('إغلاق', 'Close')} onClick={onClose}><PhoneOff className="size-7" /></CallButton>
        {!waiting && state !== 'confirmed' && <CallButton color="bg-emerald-600" label={t('اتصلوا بي', 'Call me')} onClick={start}><Phone className="size-7" /></CallButton>}
        {(waiting || busy) && <span className="grid size-14 place-items-center"><Spinner className="size-7" /></span>}
      </div>
    </div>
  );
}

function CallButton({ color, label, onClick, children }: { color: string; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 text-xs font-semibold">
      <span className={cn('grid size-14 place-items-center rounded-full transition hover:brightness-110 active:scale-95', color)}>{children}</span>{label}
    </button>
  );
}
