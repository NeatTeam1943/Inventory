import { ActionModal } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { PackingContainer, PackingItem } from '../../lib/types';

/** Takes a box off the list. Its lines stay on the list, in no box. */
export function RemoveBoxDialog({ listId, box, lines, onClose, onDone }: {
  listId: number; box: PackingContainer; lines: PackingItem[]; onClose: () => void; onDone: () => void;
}) {
  const { reloadLookups } = useSession();
  return (
    <ActionModal title={`להסיר את "${box.name}" מהרשימה?`} button="הסרת הארגז" danger
      onSave={async () => { await api.removeContainer(listId, box.location_id); await reloadLookups(); }}
      onSaved={() => { onDone(); onClose(); }} onClose={onClose}
      more={({ busy }) => <button disabled={busy} onClick={onClose}>ביטול</button>}>
      {lines.length === 0 ? <p>הארגז ריק.</p>
        : <p>{lines.length === 1 ? 'הפריט שבו יישאר' : `${lines.length} הפריטים שבו יישארו`} ברשימה, תחת "בלי ארגז".</p>}
      {lines.some((i) => i.checked) && <p>מה שכבר נארז בארגז יירשם במערכת כאילו חזר למקום שלו.</p>}
    </ActionModal>
  );
}
