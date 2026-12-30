import { useState } from 'react';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { canHold } from '../../lib/places';
import { useSession } from '../../lib/session';
import { PlacePicker } from '../PlacePicker';
import { ActionModal } from '../ui';
import { ReturnPlanFields, useReturnPlan } from './ReturnPlan';
import type { DialogProps } from './types';

export function MoveAllDialog({ locationId, locationName, onClose, onSaved }: DialogProps<'moveAll'>) {
  const { locations } = useSession();
  const [to, setTo] = useState<PickedId>('');
  const plan = useReturnPlan();
  const ready = to !== '' && canHold(locations, to, [locationId]);
  return (
    <ActionModal title={`להעביר את כל מה שב${locationName}`} button="להעביר הכל" onClose={onClose} onSaved={onSaved}
      disabled={!ready || plan.isPast}
      onSave={() => api.moveLocation(locationId, Number(to), plan.until || null, plan.reason || null)}>
      <p className="muted">כל החלקים עוברים, גם מהאזורים שבפנים, וכל אחד זוכר מאיפה הוא בא. אחר כך "החזרה למקום" מחזירה הכל.</p>
      <PlacePicker label="לאן" value={to} onChange={setTo} kinds={['competition', 'temporary', 'storage']} exclude={[locationId]} />
      {ready && <ReturnPlanFields plan={plan} example="תחרות…" />}
    </ActionModal>
  );
}
