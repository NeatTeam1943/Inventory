import { LocationImage } from '../../../components/photo/LocationImage';
import { RectPicker } from '../../../components/photo/RectPicker';
import { placeName } from '../../../lib/placeNames';
import { rectStyle } from '../../../lib/rect';
import type { Location } from '../../../lib/types';
import type { LocationDraft } from './useLocationDraft';
import type { PlaceInParent } from './usePlaceInParent';

/** Where this place is on the photo of the place around it. */
export function ParentPhoto({ parent, draft, around }: { parent: Location; draft: LocationDraft; around: PlaceInParent }) {
  return (
    <div className="field">   {/* not a <label>: it would pass a click on the photo to the "clear" button */}
      <span>איפה זה בתוך {placeName(parent)}</span>
      <Photo parent={parent} draft={draft} around={around} />
    </div>
  );
}

function Photo({ parent, draft: { rect, setRect, setParent }, around: { shown, image, drawers } }: { parent: Location; draft: LocationDraft; around: PlaceInParent }) {
  if (image === undefined) return <small className="muted">טוען תמונה…</small>;
  if (!image || !shown) {
    return <small className="muted">ל{parent.name} אין עדיין תמונה. אחרי שמוסיפים לו תמונה אפשר לסמן עליה איפה נמצא המקום הזה.</small>;
  }
  if (shown.place.id !== parent.id) {   // it is in a drawer that is marked on this photo
    return (
      <>
        <LocationImage src={image} alt={shown.place.name} onEmpty={() => setParent(shown.place.id)}
          marks={drawers.map(({ id, ...mark }) => ({ key: String(id), ...mark, place: true, active: id === shown.area?.id, onClick: () => setParent(id) }))} />
        <small>לוחצים על מגירה אחרת כדי להחליף, או על מקום ריק בתמונה כדי לבטל.</small>
      </>
    );
  }
  return (
    <RectPicker src={image} value={rect} onChange={setRect}
      hint={drawers.length ? 'לוחצים על מגירה כדי לבחור אותה, או גוררים על מקום ריק כדי לסמן. לא חובה.' : 'לא חובה: גוררים על התמונה כדי לסמן איפה המקום הזה נמצא.'}
      others={drawers.map((d) => (
        <button type="button" key={d.id} className={'mark place' + (d.content ? ' content' : '') + (rect ? ' still' : '')} title={d.title} aria-label={d.title}
          onClick={() => setParent(d.id)} style={rectStyle(d.rect)}>
          {d.label && <span dir={d.content ? 'auto' : undefined}>{d.label}</span>}
        </button>
      ))} />
  );
}
