import { useState } from 'react';
import { AreaEditor } from '../../../components/photo/AreaEditor';
import { ErrorBox, Modal } from '../../../components/ui';
import { useSession } from '../../../lib/session';
import type { Location } from '../../../lib/types';
import { useAction } from '../../../lib/useAction';
import { LocationForm } from './LocationForm';
import { useLocationDraft } from './useLocationDraft';
import { usePlaceInParent } from './usePlaceInParent';

// Marking areas gets a wide window of its own, so the photo is big (issue 54).
// startMarking opens it directly; otherwise it is a step inside the form.
export function LocationEditor({ value, onClose, startMarking = false }: { value: Partial<Location>; onClose: () => void; startMarking?: boolean }) {
  const { reloadLookups } = useSession();
  const [marking, setMarking] = useState(startMarking);
  const draft = useLocationDraft(value);
  const around = usePlaceInParent(draft);
  const a = useAction();
  const save = () => a.run(async () => { await draft.save(); await reloadLookups(); onClose(); });
  const saveButton = (disabled: boolean) => (
    <button className="primary" disabled={a.busy || disabled} onClick={save}>{a.busy ? 'שומר…' : 'שמירה'}</button>
  );
  const name = draft.place.name?.trim();

  if (marking && draft.image) {
    const back = startMarking ? onClose : () => setMarking(false);
    return (
      <Modal wide title={name ? `סימון אזורים: ${name}` : 'סימון אזורים'} onClose={back}>
        <AreaEditor src={draft.image} areas={draft.areas} onChange={draft.setAreas} />
        <ErrorBox error={a.error} />
        <div className="actions">
          {startMarking ? saveButton(false) : <button className="primary" onClick={back}>סיום הסימון</button>}
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={draft.place.id ? 'עריכת מקום' : 'מקום חדש'} onClose={onClose}>
      <LocationForm draft={draft} around={around} onMark={() => setMarking(true)} />
      <ErrorBox error={a.error} />
      <div className="actions">{saveButton(!name)}</div>
    </Modal>
  );
}
