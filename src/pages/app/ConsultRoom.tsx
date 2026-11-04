// غرفة الاستشارة: محادثة مباشرة تتحدث كل ثانيتين، وعلامة خضراء عند وجود الطرفين، ثم تقييم متبادل بعد الانتهاء
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUp, CheckCircle2, CircleSlash, Clock } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { RatingLine, SessionStatusChip, StarsInput, type ConsultSession } from '@/components/consult/shared';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { Modal, Skeleton } from '@/components/ui/misc';
import { api, errText } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import type { Message } from '@/lib/types';

type Sync = ConsultSession & { meId: string; otherOnline: boolean; bothOnline: boolean; otherReviewed: boolean; items: Message[] };
const MAX = 1000;
const SYSTEM_EN: Record<string, string> = { 'بدأت الجلسة': 'The session has started', 'انتهت الجلسة': 'The session has ended' };

function Presence({ s }: { s: Sync }) {
  const { t } = usePrefs();
  if (s.status !== 'active') return <SessionStatusChip status={s.status} />;
  if (s.bothOnline) return (
    <span role="status" className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">
      <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75 motion-reduce:animate-none" /><span className="relative inline-flex size-2.5 rounded-full bg-white" /></span>
      {t('الطرفان في المحادثة', 'Both are in the chat')}
    </span>
  );
  return (
    <span role="status" className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold text-muted">
      <span className="size-2.5 rounded-full bg-muted" />{t('بانتظار دخول الطرف الآخر', 'Waiting for the other side')}
    </span>
  );
}

function ReviewForm({ id, name, onDone }: { id: string; name: string; onDone: () => void }) {
  const { t, lang } = usePrefs();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await api(`/consult/sessions/${id}/review`, { method: 'POST', body: { rating, comment: comment.trim() || undefined } }); onDone(); }
    catch (x) { setErr(errText(x, lang)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-3 border-t border-line bg-surface p-4">
      <p className="font-semibold">{t(`كيف كانت جلستك مع ${name}؟`, `How was your session with ${name}?`)}</p>
      <StarsInput value={rating} onChange={setRating} />
      <label className="block"><span className="sr-only">{t('تعليق', 'Comment')}</span><Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} rows={2} placeholder={t('تعليق اختياري', 'Optional comment')} /></label>
      {err && <p role="alert" className="text-sm font-medium underline decoration-brand decoration-2 underline-offset-4">{err}</p>}
      <Button type="submit" loading={busy} disabled={!rating}>{t('إرسال التقييم', 'Submit rating')}</Button>
    </form>
  );
}

export default function ConsultRoom() {
  const { id = '' } = useParams();
  const { t, lang, date } = usePrefs();
  const toast = useToast();
  const { refresh } = useAuth();
  const [s, setS] = useState<Sync | null>(null);
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTs = useRef<string | null>(null);

  const merge = useCallback((incoming: Message[]) => {
    if (!incoming.length) return;
    setMsgs((cur) => {
      const have = new Set(cur.map((m) => m.id));
      const add = incoming.filter((m) => !have.has(m.id));
      return add.length ? [...cur, ...add].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)) : cur;
    });
    const last = incoming[incoming.length - 1].createdAt;
    if (!lastTs.current || +new Date(last) > +new Date(lastTs.current)) lastTs.current = last;
  }, []);

  const pull = useCallback(async () => {
    const q = lastTs.current ? `?after=${encodeURIComponent(lastTs.current)}` : '';
    const r = await api<Sync>(`/consult/sessions/${id}/sync${q}`);
    setS(r); setLoadErr(null); merge(r.items);
    return r;
  }, [id, merge]);

  // وجود الطرف يعتمد على هذا الاستعلام، فإذا أخفى التبويب يتوقف وتختفي العلامة الخضراء عند الطرف الآخر
  useEffect(() => {
    let alive = true;
    const tick = () => { if (!document.hidden) pull().catch((e) => { if (alive) setLoadErr(e); }); };
    tick();
    const iv = setInterval(tick, 2000);
    document.addEventListener('visibilitychange', tick);
    return () => { alive = false; clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [pull]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs, s?.status]);

  async function send() {
    const body = text.trim();
    if (!body || body.length > MAX || !s) return;
    setText(''); stick.current = true;
    try { merge([await api<Message>(`/consult/sessions/${id}/messages`, { method: 'POST', body: { body } })]); }
    catch (e) { setText(body); toast(errText(e, lang), 'err'); }
  }
  async function act(kind: 'accept' | 'decline' | 'cancel' | 'end') {
    setBusy(kind);
    try { await api(`/consult/sessions/${id}/${kind}`, { method: 'POST', body: {} }); setConfirmEnd(false); await pull(); refresh(); }
    catch (e) { toast(errText(e, lang), 'err'); } finally { setBusy(null); }
  }

  if (!s) return loadErr != null
    ? <div className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-8 text-center"><p role="alert" className="font-medium">{errText(loadErr, lang)}</p><Link to="/app/consult" className="mt-3 inline-block font-semibold text-brand-text underline underline-offset-4">{t('الرجوع للاستشارات', 'Back to consultations')}</Link></div>
    : <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-20" /><Skeleton className="h-96" /></div>;

  const over = text.length > MAX;
  return (
    <div className="mx-auto flex h-[calc(100dvh-13rem)] min-h-[30rem] sm:h-[calc(100dvh-9rem)] max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-3 sm:px-4">
        <Link to="/app/consult" aria-label={t('رجوع', 'Back')} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface-2"><ArrowLeft className="size-5 ltr:rotate-0 rtl:rotate-180" /></Link>
        <Avatar name={s.other.name} src={s.other.avatarUrl} className="size-11 shrink-0" />
        <div className="min-w-0 flex-1 basis-32">
          <p className="truncate font-semibold">{s.other.name}</p>
          <RatingLine avg={s.other.ratingAvg} count={s.other.ratingCount} />
        </div>
        <Presence s={s} />
        {s.status === 'active' && <Button size="sm" variant="outline" onClick={() => setConfirmEnd(true)}>{t('إنهاء الجلسة', 'End session')}</Button>}
      </header>

      <div className="border-b border-line bg-surface-2/60 px-4 py-2.5 text-sm"><span className="font-semibold">{t('موضوع الاستشارة', 'Topic')}: </span><span className="whitespace-pre-wrap break-words text-muted">{s.topic}</span></div>

      <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} aria-live="polite" className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-4 sm:px-5">
        {s.status === 'requested' && (
          <div className="mx-auto max-w-md py-8 text-center">
            <Clock className="mx-auto size-10 text-brand-text" />
            {s.role === 'client' ? <>
              <p className="mt-3 text-lg font-semibold">{t('طلبك عند المستشار', 'Your request is with the advisor')}</p>
              <p className="mt-1 text-sm text-muted">{t('تبدأ المحادثة فور قبوله. يُلغى الطلب تلقائياً إذا لم يرد خلال 24 ساعة.', 'The chat starts once accepted. The request is cancelled if there is no reply within 24 hours.')}</p>
              <Button className="mt-4" variant="outline" size="sm" loading={busy === 'cancel'} onClick={() => act('cancel')}>{t('إلغاء الطلب', 'Cancel request')}</Button>
            </> : <>
              <p className="mt-3 text-lg font-semibold">{t(`${s.other.name} يطلب استشارتك`, `${s.other.name} is requesting your advice`)}</p>
              <div className="mt-4 flex justify-center gap-2">
                <Button size="sm" loading={busy === 'accept'} disabled={!!busy} onClick={() => act('accept')}>{t('قبول وبدء الجلسة', 'Accept and start')}</Button>
                <Button size="sm" variant="outline" loading={busy === 'decline'} disabled={!!busy} onClick={() => act('decline')}>{t('اعتذار', 'Decline')}</Button>
              </div>
            </>}
          </div>
        )}
        {(s.status === 'declined' || s.status === 'cancelled') && (
          <div className="mx-auto max-w-md py-8 text-center"><CircleSlash className="mx-auto size-10 text-muted" /><p className="mt-3 font-semibold">{s.status === 'declined' ? t('اعتذر المستشار عن هذا الطلب', 'The advisor declined this request') : t('أُلغي هذا الطلب', 'This request was cancelled')}</p>{s.role === 'client' && <Link to="/consult" className="mt-3 inline-block font-semibold text-brand-text underline underline-offset-4">{t('اختر مستشاراً آخر', 'Choose another advisor')}</Link>}</div>
        )}
        {msgs.map((m) => m.kind === 'system' ? (
          <div key={m.id} className="flex justify-center py-1.5"><span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted">{lang === 'en' ? SYSTEM_EN[m.body] ?? m.body : m.body}</span></div>
        ) : (
          <div key={m.id} className={cn('flex', m.senderId === s.meId ? 'justify-end' : 'justify-start')}>
            <div className={cn('max-w-[85%] rounded-2xl px-3.5 py-2 sm:max-w-[70%]', m.senderId === s.meId ? 'rounded-ee-md bg-brand text-on-brand' : 'rounded-es-md bg-surface-2 text-ink')}>
              <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
              <p className={cn('num mt-0.5 text-end text-xs', m.senderId === s.meId ? 'text-on-brand/70' : 'text-muted')}>{date(m.createdAt, { hour: 'numeric', minute: '2-digit' })}</p>
            </div>
          </div>
        ))}
      </div>

      {s.status === 'active' && (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-line p-3 sm:p-4">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t('اكتب رسالة', 'Write a message')}</span>
            <textarea value={text} rows={2} placeholder={t('اكتب رسالتك…', 'Write your message…')} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              className={cn('block w-full resize-none rounded-2xl border bg-surface px-4 py-2.5 outline-none focus:ring-4 focus:ring-brand/20', over ? 'border-ink' : 'border-line focus:border-brand')} />
          </label>
          <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!text.trim() || over} aria-label={t('إرسال', 'Send')}><ArrowUp className="size-5" /></Button>
        </form>
      )}
      {s.status === 'ended' && (s.canReview
        ? <ReviewForm id={id} name={s.other.name} onDone={() => { toast(t('شكراً لتقييمك', 'Thanks for your rating')); pull().catch(() => {}); }} />
        : <p className="flex items-center justify-center gap-2 border-t border-line p-4 text-sm font-medium text-muted"><CheckCircle2 className="size-4 shrink-0 text-emerald-600" />{s.otherReviewed ? t('قيّم الطرفان هذه الجلسة', 'Both sides have rated this session') : t('تم إرسال تقييمك، وبانتظار تقييم الطرف الآخر', 'Your rating is in, waiting for the other side')}</p>)}

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title={t('إنهاء الجلسة؟', 'End this session?')}>
        <p className="text-muted">{t('تتوقف المحادثة للطرفين، ثم يقيّم كل طرف الآخر.', 'The chat stops for both sides, then each rates the other.')}</p>
        <div className="mt-5 flex gap-2">
          <Button loading={busy === 'end'} onClick={() => act('end')}>{t('إنهاء الجلسة', 'End session')}</Button>
          <Button variant="outline" onClick={() => setConfirmEnd(false)}>{t('متابعة المحادثة', 'Keep chatting')}</Button>
        </div>
      </Modal>
    </div>
  );
}
