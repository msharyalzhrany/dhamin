// أجزاء رأس المحادثة: حالة اتصال الطرف الآخر (أخضر/أصفر/أحمر) واختيار ثيم المحادثة
import { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { usePrefs } from '@/providers/prefs';
import { cn } from '@/lib/utils';

export type Presence = 'online' | 'away' | 'left';

const DOT: Record<Presence, string> = { online: 'bg-emerald-500', away: 'bg-amber-400', left: 'bg-red-500' };

export function PresenceDot({ state, className }: { state: Presence | null; className?: string }) {
  if (!state) return null;
  return <span aria-hidden className={cn('size-3.5 rounded-full ring-2 ring-surface', DOT[state], className)} />;
}

/** النص يرافق اللون دائماً. offline = انقطع اتصالي أنا */
export function PresenceBadge({ state, offline }: { state: Presence | null; offline: boolean }) {
  const { t } = usePrefs();
  const s: Presence | null = offline ? 'away' : state;
  if (!s) return null;
  const label = offline ? t('انقطع اتصالك، نعيد المحاولة', 'You lost connection, retrying')
    : s === 'online' ? t('متصل الآن', 'Connected') : s === 'away' ? t('الاتصال منقطع', 'Disconnected') : t('غادر المحادثة', 'Left the chat');
  return (
    <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold">
      <span aria-hidden className={cn('size-2 rounded-full', DOT[s], s === 'online' && 'animate-pulse')} />{label}
    </span>
  );
}

const THEMES = [
  { id: 'dhamin', ar: 'ضامن', en: 'Dhamin', color: 'var(--brand)' },
  { id: 'emerald', ar: 'زمردي', en: 'Emerald', color: '#0f6b62' },
  { id: 'sand', ar: 'رملي', en: 'Sand', color: '#825327' },
  { id: 'violet', ar: 'بنفسجي', en: 'Violet', color: '#5646b0' },
  { id: 'night', ar: 'ليلي', en: 'Night', color: '#0b1220' },
];
const KEY = 'dhamin.chatTheme';

export function useChatTheme() {
  const [theme, set] = useState(() => { try { return localStorage.getItem(KEY) || 'dhamin'; } catch { return 'dhamin'; } });
  return [theme, (v: string) => { set(v); try { localStorage.setItem(KEY, v); } catch { /* التخزين معطّل */ } }] as const;
}

export function ChatThemePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('ثيم المحادثة', 'Chat theme')} className="grid size-10 place-items-center rounded-full hover:bg-surface-2">
        <Palette className="size-5" />
      </button>
      {open && (
        <div role="radiogroup" aria-label={t('ثيم المحادثة', 'Chat theme')} className="absolute end-0 top-12 z-20 w-44 rounded-2xl border border-line bg-surface p-1.5 shadow-card">
          {THEMES.map((th) => (
            <button key={th.id} type="button" role="radio" aria-checked={value === th.id} onClick={() => { onChange(th.id); setOpen(false); }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium hover:bg-surface-2">
              <span aria-hidden className="size-6 rounded-full ring-1 ring-line" style={{ background: th.color }} />
              <span className="flex-1 text-start">{t(th.ar, th.en)}</span>
              {value === th.id && <Check className="size-4 text-brand-text" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
