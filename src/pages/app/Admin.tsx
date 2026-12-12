// لوحة الإدارة /app/admin?s=… — نظرة عامة، بلاغات، تذاكر، مستشارون، ثم المستخدمون والإعلانات والصفقات
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Pencil, Trash2, SquarePen } from 'lucide-react';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import { useAuth } from '@/providers/auth';
import { useMeta, nameOf } from '@/providers/meta';
import { useApi } from '@/lib/useApi';
import { api, errText } from '@/lib/api';
import { Modal, Spinner } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Avatar } from '@/components/Avatar';
import { KindChip, StatusChip } from '@/components/deals/shared';
import { AdvisorReview } from '@/components/consult/AdvisorReview';
import { Overview, type Stats } from '@/components/admin/Overview';
import { Reports } from '@/components/admin/Reports';
import { DataTable } from '@/components/admin/DataTable';
import { ADMIN_SECTIONS, type AdminSection } from '@/components/admin/AdminShell';
import { cn } from '@/lib/utils';
import type { DealStatus } from '@/lib/types';

export type AdminUser = { id: string; name: string; email: string; phone: string | null; accountType: string; createdAt: string };
export type AdminProperty = { id: string; ownerId: string; title: string; listingType: string; propertyType: string; district: string; price: number; status: string; createdAt: string };
export type AdminDeal = { id: string; kind: 'sale' | 'rent' | 'invest'; status: DealStatus; agreedPrice: number; ownerId: string; counterpartyId: string; createdAt: string };
type Ticket = { id: string; subject: string; body: string; status: string; userId: string; dealId: string | null; createdAt: string };
type Data = { counts: Record<string, number>; stats: Stats; users: AdminUser[]; properties: AdminProperty[]; deals: AdminDeal[]; tickets: Ticket[] };

const ACCOUNT: Record<string, [string, string]> = { individual: ['فرد', 'Individual'], company: ['منشأة', 'Company'], staff: ['مشرف', 'Staff'] };
const PROP: Record<string, [string, string, string]> = {
  active: ['نشط', 'Active', 'bg-emerald-600 text-white'], reserved: ['محجوز', 'Reserved', 'bg-amber-400 text-black'],
  closed: ['مغلق', 'Closed', 'bg-surface-2 text-muted'], archived: ['مخفي', 'Hidden', 'bg-red-600 text-white'],
  deleted: ['حذفه المالك', 'Deleted by owner', 'bg-surface-2 text-muted'],
};
const DEAL_STATUSES: DealStatus[] = ['negotiating', 'agreed', 'awaiting_signatures', 'awaiting_transfer', 'awaiting_receipt', 'completed', 'cancelled', 'disputed'];

type Edit = { key: string; label: string; type?: 'number'; options?: { id: string; label: string }[] };
type Target = { kind: 'users' | 'properties' | 'deals'; id: string; name: string };

export default function Admin() {
  const { t, lang, money, num, date } = usePrefs();
  const meta = useMeta();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const section: AdminSection = ADMIN_SECTIONS.find((s) => s.id === params.get('s'))?.id ?? 'overview';
  const { data, error, loading, reload } = useApi<Data>('/admin/overview', { poll: 30000 });
  const [editing, setEditing] = useState<(Target & { form: Record<string, string> }) | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <div className="grid place-items-center py-20"><Spinner className="size-8" /></div>;
  if (!data) return <p className="mx-auto max-w-xl rounded-3xl border border-line bg-surface p-8 text-center font-semibold" role="alert">{errText(error, lang)}</p>;

  const changed = () => { reload(); window.dispatchEvent(new Event('dhamin:admin-changed')); };
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast(ok); setEditing(null); setDeleting(null); setTicket(null); changed(); }
    catch (e) { toast(errText(e, lang), 'err'); }
    finally { setBusy(false); }
  }

  const people = new Map(data.users.map((u) => [u.id, u]));
  const who = (id: string) => people.get(id)?.name ?? '—';
  const day = (d: string) => date(d, { year: 'numeric', month: 'short', day: 'numeric', calendar: 'gregory' });
  const listingsOf = new Map<string, number>();
  for (const p of data.properties) listingsOf.set(p.ownerId, (listingsOf.get(p.ownerId) ?? 0) + 1);
  const options = (m: Record<string, string[]>) => Object.entries(m).map(([id, v]) => ({ id, label: t(v[0], v[1]) }));
  const ticketOptions = meta.ticketStatuses.map((s) => ({ id: s.id as string, label: lang === 'ar' ? s.ar : s.en }));
  const note = t('يعرض أحدث 200', 'Showing the latest 200');

  const FIELDS: Record<'users' | 'properties', Edit[]> = {
    users: [{ key: 'name', label: t('الاسم', 'Name') }, { key: 'phone', label: t('الجوال', 'Phone') }, { key: 'accountType', label: t('نوع الحساب', 'Account type'), options: options(ACCOUNT) }],
    properties: [{ key: 'title', label: t('العنوان', 'Title') }, { key: 'price', label: t('السعر', 'Price'), type: 'number' }, { key: 'status', label: t('الحالة', 'Status'), options: options(PROP) }],
  };
  const iconBtn = 'inline-grid size-9 place-items-center rounded-lg hover:bg-surface-2';
  const rowActions = (target: Target, form?: Record<string, string>, canDelete = true) => (
    <span className="inline-flex gap-1">
      {form && <button type="button" className={iconBtn} aria-label={`${t('تعديل', 'Edit')}: ${target.name}`} onClick={() => setEditing({ ...target, form })}><Pencil className="size-4" /></button>}
      {canDelete && <button type="button" className={cn(iconBtn, 'text-red-600')} aria-label={`${t('حذف', 'Delete')}: ${target.name}`} onClick={() => setDeleting(target)}><Trash2 className="size-4" /></button>}
    </span>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {section === 'overview' && <Overview stats={data.stats} counts={data.counts} users={data.users} deals={data.deals} who={who} onGo={(s) => nav(`/app/admin?s=${s}`)} />}
      {section === 'reports' && <Reports onChanged={changed} />}
      {section === 'advisors' && <AdvisorReview />}

      {section === 'users' && (
        <DataTable key="users" rows={data.users} rowKey={(u) => u.id} note={note} searchText={(u) => `${u.name} ${u.email} ${u.phone ?? ''}`}
          filter={{ of: (u) => u.accountType, options: options(ACCOUNT) }}
          columns={[
            { head: t('المستخدم', 'User'), cell: (u) => <span className="flex items-center gap-3"><Avatar name={u.name} className="size-10" /><span className="min-w-0"><span className="block font-bold">{u.name}</span><span className="block text-xs text-muted" dir="ltr">{u.email}</span></span></span> },
            { head: t('الجوال', 'Phone'), cell: (u) => <span className="num" dir="ltr">{u.phone ?? '—'}</span> },
            { head: t('نوع الحساب', 'Type'), cell: (u) => (ACCOUNT[u.accountType] ? t(...ACCOUNT[u.accountType]) : u.accountType) },
            { head: t('إعلاناته', 'Listings'), cell: (u) => <span className="num">{num(listingsOf.get(u.id) ?? 0)}</span> },
            { head: t('تاريخ التسجيل', 'Joined'), cell: (u) => day(u.createdAt) },
          ]}
          actions={(u) => rowActions({ kind: 'users', id: u.id, name: u.name }, { name: u.name, phone: u.phone ?? '', accountType: u.accountType }, u.id !== user?.id)} />
      )}

      {section === 'properties' && (
        <DataTable key="properties" rows={data.properties} rowKey={(p) => p.id} note={note} searchText={(p) => `${p.title} ${who(p.ownerId)} ${nameOf(meta.districts, p.district, lang)}`}
          filter={{ of: (p) => p.status, options: options(PROP) }}
          columns={[
            { head: t('الإعلان', 'Listing'), cell: (p) => <span className="block max-w-xs"><Link to={`/properties/${p.id}`} className="block truncate font-bold hover:text-brand-text">{p.title}</Link><span className="block text-xs text-muted">{nameOf(meta.propertyTypes, p.propertyType, lang)} · {nameOf(meta.districts, p.district, lang)}</span></span> },
            { head: t('العرض', 'Offer'), cell: (p) => nameOf(meta.listingTypes, p.listingType, lang) },
            { head: t('السعر', 'Price'), cell: (p) => <span className="num whitespace-nowrap font-semibold">{money(p.price)}</span> },
            { head: t('المالك', 'Owner'), cell: (p) => who(p.ownerId) },
            { head: t('الحالة', 'Status'), cell: (p) => { const s = PROP[p.status]; return s ? <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', s[2])}>{t(s[0], s[1])}</span> : p.status; } },
          ]}
          actions={(p) => (
            <span className="inline-flex gap-1">
              <Link to={`/app/properties/${p.id}/edit`} className={iconBtn} aria-label={`${t('تعديل كامل', 'Full edit')}: ${p.title}`} title={t('تعديل كامل', 'Full edit')}><SquarePen className="size-4" /></Link>
              {rowActions({ kind: 'properties', id: p.id, name: p.title }, { title: p.title, price: String(p.price), status: p.status })}
            </span>
          )} />
      )}

      {section === 'deals' && (
        <DataTable key="deals" rows={data.deals} rowKey={(d) => d.id} note={note} searchText={(d) => `${who(d.ownerId)} ${who(d.counterpartyId)}`}
          filter={{ of: (d) => d.status, options: DEAL_STATUSES.map((id) => ({ id, label: nameOf(meta.dealStatuses, id, lang) })) }}
          columns={[
            { head: t('المالك', 'Owner'), cell: (d) => <span className="font-bold">{who(d.ownerId)}</span> },
            { head: t('الطرف الثاني', 'Counterparty'), cell: (d) => who(d.counterpartyId) },
            { head: t('النوع', 'Kind'), cell: (d) => <KindChip kind={d.kind} /> },
            { head: t('القيمة', 'Amount'), cell: (d) => <span className="num whitespace-nowrap font-semibold">{money(d.agreedPrice)}</span> },
            { head: t('الحالة', 'Status'), cell: (d) => <StatusChip status={d.status} /> },
            { head: t('التاريخ', 'Date'), cell: (d) => day(d.createdAt) },
          ]}
          actions={(d) => rowActions({ kind: 'deals', id: d.id, name: `${who(d.ownerId)} / ${who(d.counterpartyId)}` })} />
      )}

      {section === 'tickets' && (
        <DataTable key="tickets" rows={data.tickets} rowKey={(x) => x.id} searchText={(x) => `${x.subject} ${x.body} ${who(x.userId)}`}
          filter={{ of: (x) => x.status, options: ticketOptions }}
          columns={[
            { head: t('الموضوع', 'Subject'), cell: (x) => <span className="block max-w-sm"><span className="block truncate font-bold">{x.subject}</span><span className="block truncate text-xs text-muted">{x.body}</span></span> },
            { head: t('المستخدم', 'User'), cell: (x) => who(x.userId) },
            { head: t('الحالة', 'Status'), cell: (x) => nameOf(meta.ticketStatuses, x.status, lang) },
            { head: t('التاريخ', 'Date'), cell: (x) => day(x.createdAt) },
          ]}
          actions={(x) => <Button size="sm" variant="outline" onClick={() => setTicket(x)}>{t('معالجة', 'Handle')}</Button>} />
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={t('تعديل', 'Edit')}>
        {editing && editing.kind !== 'deals' && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api(`/admin/${editing.kind}/${editing.id}`, { method: 'PATCH', body: editing.form }), t('تم الحفظ', 'Saved')); }}>
            {FIELDS[editing.kind].map((f) => {
              const set = (v: string) => setEditing({ ...editing, form: { ...editing.form, [f.key]: v } });
              return f.options ? (
                <label key={f.key} className="block space-y-1.5 text-sm font-semibold">{f.label}
                  <select value={editing.form[f.key]} onChange={(e) => set(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink">
                    {f.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
              ) : (
                <Field key={f.key} label={f.label}>{(id) => <Input id={id} type={f.type ?? 'text'} value={editing.form[f.key]} onChange={(e) => set(e.target.value)} />}</Field>
              );
            })}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setEditing(null)}>{t('إلغاء', 'Cancel')}</Button><Button type="submit" disabled={busy}>{t('حفظ', 'Save')}</Button></div>
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={t('تأكيد الحذف', 'Confirm deletion')}>
        {deleting && (
          <div className="space-y-4">
            <p className="font-bold">{deleting.name}</p>
            <p className="text-sm leading-relaxed text-muted">{deleting.kind === 'users' ? t('حذف المستخدم يحذف معه عقاراته وصفقاته ومحادثاته نهائياً.', 'Deleting a user permanently deletes their listings, deals and chats.') : t('الحذف نهائي ولا يمكن التراجع عنه.', 'This is permanent and cannot be undone.')}</p>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDeleting(null)}>{t('تراجع', 'Keep')}</Button>
              <button type="button" disabled={busy} onClick={() => run(() => api(`/admin/${deleting.kind}/${deleting.id}`, { method: 'DELETE' }), t('تم الحذف', 'Deleted'))} className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white disabled:opacity-50"><Trash2 className="size-4" />{t('احذف نهائياً', 'Delete permanently')}</button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!ticket} onClose={() => setTicket(null)} title={t('تذكرة دعم', 'Support ticket')}>
        {ticket && (
          <div className="space-y-4">
            <div><p className="text-lg font-bold">{ticket.subject}</p><p className="text-sm text-muted">{who(ticket.userId)} · {day(ticket.createdAt)}</p></div>
            <p className="whitespace-pre-wrap break-words rounded-2xl bg-surface-2 p-4 leading-relaxed">{ticket.body}</p>
            <p className="text-sm font-semibold">{t('غيّر الحالة', 'Set status')}</p>
            <div className="flex flex-wrap gap-2">
              {ticketOptions.map((o) => <Button key={o.id} size="sm" variant={ticket.status === o.id ? 'primary' : 'outline'} disabled={busy || ticket.status === o.id} onClick={() => run(() => api(`/admin/tickets/${ticket.id}`, { method: 'PATCH', body: { status: o.id } }), t('تم تحديث التذكرة', 'Ticket updated'))}>{o.label}</Button>)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
