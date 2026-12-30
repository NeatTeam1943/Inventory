import { toPickedId, type PickedId } from '../../lib/forms';
import { placeName } from '../../lib/placeNames';
import type { ItemHome } from '../../lib/types';

/** One of the part's homes, or none. */
export function HomeSelect({ homes, value, onChange }: { homes: ItemHome[]; value: PickedId; onChange: (id: PickedId) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(toPickedId(e.target.value))}>
      <option value="">בלי בית</option>
      {homes.map((h) => <option key={h.location_id} value={h.location_id}>{placeName(h.location_id, h.location_name)}</option>)}
    </select>
  );
}
