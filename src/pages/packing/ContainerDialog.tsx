import { useState } from 'react';
import { PlaceSelect } from '../../components/PlaceSelect';
import { ActionModal, Field } from '../../components/ui';
import { api } from '../../lib/api';
import { orNull, type PickedId } from '../../lib/forms';
import { useSession } from '../../lib/session';

export function ContainerDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const { locations, reloadLookups } = useSession();
  const [existing, setExisting] = useState<PickedId>('');
  const [name, setName] = useState('');
  const isNew = existing === '';
  const boxes = locations.filter((l) => l.kind === 'competition');
  return (
    <ActionModal title="ארגז ליציאה" button="הוספה" disabled={isNew && !name.trim()}
      onSave={async () => { await api.addContainer(listId, orNull(existing), name.trim() || null); await reloadLookups(); }}
      onSaved={() => { onDone(); onClose(); }} onClose={onClose}>
      {boxes.length > 0 && (
        <Field label="ארגז קיים">
          <PlaceSelect label="ארגז קיים" empty="ארגז חדש…" options={boxes} value={existing} onChange={setExisting} />
        </Field>
      )}
      {isNew && (
        <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="טוט 1, טוט כלים…" /></Field>
      )}
    </ActionModal>
  );
}
