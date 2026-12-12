// زر حذف الإعلان مع تأكيد (صاحب العقار أو الأدمن)
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/misc';
import { usePrefs } from '@/providers/prefs';
import { useToast } from '@/providers/toast';
import { api, errText } from '@/lib/api';

export function DeleteListing({ id, title, onDeleted, className }: { id: string; title: string; onDeleted: () => void; className?: string }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await api(`/properties/${id}`, { method: 'DELETE' });
      toast(t('تم حذف الإعلان', 'Listing deleted'));
      setOpen(false);
      onDeleted();
    } catch (e) {
      toast(errText(e, lang), 'err');
    } finally { setBusy(false); }
  }

  return (
    <>
      <Button size="sm" variant="ghost" className={className} onClick={() => setOpen(true)}><Trash2 className="size-4" />{t('حذف', 'Delete')}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('حذف الإعلان؟', 'Delete this listing?')}>
        <p className="text-sm leading-relaxed text-muted">{t('سيُحذف الإعلان وصوره ومحادثاته نهائياً ولا يمكن التراجع.', 'The listing, its photos and its chats will be deleted permanently.')}</p>
        <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm font-semibold">{title}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>{t('إلغاء', 'Cancel')}</Button>
          <Button variant="dark" loading={busy} onClick={remove}><Trash2 className="size-4" />{t('حذف نهائي', 'Delete')}</Button>
        </div>
      </Modal>
    </>
  );
}
