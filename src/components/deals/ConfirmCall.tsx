// تأكيد العملية: مكالمة حقيقية على جوال صاحب الحساب إن كان السيرفر مفعّلاً له (me.realCalls)، وإلا تأكيد مباشر بزر.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, PhoneOff } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Modal, Spinner } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useAuth } from '@/providers/auth';
import { api, errText } from '@/lib/api';
import { cn } from '@/lib/utils';

type Proof = { callKey: string } | { callId: string };
type Props = { open: boolean; onClose: () => void; ask: string; busy: boolean; error?: string; dealId: string; step: 'transfer' | 'receipt'; onConfirm: (proof: Proof) => void };

export function ConfirmCall(props: Props) {
  const { t } = usePrefs();
  const { me } = useAuth();
  const real = !!me?.realCalls && !!me.user.phone;
  return (
    <Modal open={props.open} onClose={props.onClose} title={real ? t('مكالمة التأكيد', 'Confirmation call') : t('تأكيد العملية', 'Confirm')} className="max-w-sm">
      {real ? <RealCall {...props} /> : <PlainConfirm {...props} />}
    </Modal>
  );
}

// بلا مكالمة حقيقية (رقم غير مفعّل له الاتصال): تأكيد مباشر بزر، دون أي مكالمة وهمية
function PlainConfirm({ onClose, ask, busy, error, onConfirm }: Props) {
  const { t } = usePrefs();
  const { me } = useAuth();
  if (!me?.user.phone) return (
    <div className="space-y-3 text-center">
      <p className="leading-relaxed">{t('لتأكيد العملية أضف رقم جوالك أولاً.', 'Add your mobile number to confirm this.')}</p>
      <Link to="/app/profile" className="font-semibold text-brand-text underline underline-offset-4">{t('افتح ملفي الشخصي', 'Open my profile')}</Link>
    </div>
  );
  return (
    <div className="space-y-4 text-center">
      <p className="leading-relaxed">{ask}</p>
      {error && <p role="alert" className="text-sm font-medium underline decoration-brand decoration-2 underline-offset-4">{error}</p>}
      <div className="flex justify-center gap-3">
        <Button type="button" variant="outline" onClick={onClose}>{t('إلغاء', 'Cancel')}</Button>
        <Button type="button" loading={busy} onClick={() => onConfirm({ callKey: '1' })}>{t('تأكيد', 'Confirm')}</Button>
      </div>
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
