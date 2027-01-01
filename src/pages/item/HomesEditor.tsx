import { useState } from 'react';
import { LocationImage } from '../../components/photo/LocationImage';
import { RectPicker } from '../../components/photo/RectPicker';
import { PlacePicker } from '../../components/PlacePicker';
import { ErrorBox, Field } from '../../components/ui';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { useLocationImage } from '../../lib/images';
import { placeName } from '../../lib/placeNames';
import { canHold, photoOf } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { ItemHome, Rect } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { HomeAreaEditor } from './HomeAreaEditor';
import { canPickArea } from './useHomeArea';

/** The permanent places of a part. A part that was not saved yet (no id) has none. */
export function HomesEditor({ itemId }: { itemId: number | null }) {
  const { data, reload } = useLoad<ItemHome[]>(() => (itemId ? api.homes({ item: itemId }) : Promise.resolve([])), [itemId]);
  const { locations } = useSession();
  if (!itemId) return null;
  const homes = data ?? [];
  return (
    <>
      <h2>איפה הוא גר (בית)</h2>
      <p className="muted">מקום האחסון הקבוע. אפשר כמה. הסימון על התמונה נעשה במחשב.</p>
      {homes.map((h) => (canPickArea(locations, h.location_id)
        ? <HomeAreaEditor key={h.location_id} itemId={itemId} home={h} homes={homes} onChange={reload} />
        : <HomeEditor key={h.location_id} itemId={itemId} home={h} onChange={reload} />))}
      <AddHome itemId={itemId} existing={homes.map((h) => h.location_id)} onAdded={reload} />
    </>
  );
}

/** The home on a photo. A drawer usually has no photo of its own: it is shown on the photo of its
 *  cabinet (issue 143). The part's own spot can be marked only on the photo of the home itself. */
function HomePhoto({ placeId, rect, onRect }: { placeId: number; rect: Rect | null; onRect: (r: Rect | null) => void }) {
  const { locations } = useSession();
  const view = photoOf(locations, placeId);
  const image = useLocationImage(view?.place.id, view?.place.has_image);
  if (!view) return <p className="muted">למקום אין תמונה עדיין.</p>;
  if (!image) return <p className="muted">טוען תמונה…</p>;
  if (!view.area) return <RectPicker src={image} value={rect} onChange={onRect} />;
  const { id, name, image_rect } = view.area;
  return (
    <div className="field">
      <LocationImage src={image} alt={view.place.name} marks={image_rect ? [{ key: String(id), rect: image_rect, label: name, place: true, active: true }] : []} />
      {!image_rect && <small>{name} עוד לא מסומן על התמונה של {view.place.name}.</small>}
    </div>
  );
}

function HomeEditor({ itemId, home, onChange }: { itemId: number; home: ItemHome; onChange: () => void }) {
  const [rect, setRect] = useState<Rect | null>(home.image_rect);
  const [cell, setCell] = useState(home.cell ?? '');
  const { busy, error, run } = useAction();
  return (
    <div className="card">
      <h3>{placeName(home.location_id, home.location_name)}</h3>
      <HomePhoto placeId={home.location_id} rect={rect} onRect={setRect} />
      <Field label="תא / מדף"><input value={cell} onChange={(e) => setCell(e.target.value)} /></Field>
      <ErrorBox error={error} />
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => run(() => api.setHome(itemId, home.location_id, rect, cell || null, home.notes), onChange)}>שמירת הבית</button>
        <button className="danger" disabled={busy} onClick={() => run(() => api.removeHome(itemId, home.location_id), onChange)}>הסרה</button>
      </div>
    </div>
  );
}

function AddHome({ itemId, existing, onAdded }: { itemId: number; existing: number[]; onAdded: () => void }) {
  const { locations } = useSession();
  const [place, setPlace] = useState<PickedId>('');
  const { busy, error, run } = useAction();
  const ready = place !== '' && canHold(locations, place, existing);
  return (
    <div>
      <PlacePicker label="הוספת בית" value={place} onChange={setPlace} kinds={['storage']} exclude={existing} />
      <button disabled={!ready || busy} onClick={() => run(() => api.setHome(itemId, Number(place), null, null, null), () => { setPlace(''); onAdded(); })}>הוספה</button>
      <ErrorBox error={error} />
    </div>
  );
}
