import { LocationImage } from '../../components/photo/LocationImage';
import { RectPicker } from '../../components/photo/RectPicker';
import { ErrorBox, Field, Options } from '../../components/ui';
import { api } from '../../lib/api';
import { useAreaMark } from '../../lib/areaLabels';
import { placeName } from '../../lib/placeNames';
import { pathTo } from '../../lib/places';
import { rectStyle } from '../../lib/rect';
import { useSession } from '../../lib/session';
import type { ItemHome } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useHomeArea, type HomeArea } from './useHomeArea';

/** A home in a cabinet that has areas or a photo: pick one of its areas, or mark a new one. */
export function HomeAreaEditor({ itemId, home, homes, onChange }: { itemId: number; home: ItemHome; homes: ItemHome[]; onChange: () => void }) {
  const area = useHomeArea(itemId, home, homes);
  const { busy, error, run } = useAction();
  const { cabinet } = area;
  return (
    <div className="card">
      <h3>{placeName(home.location_id, home.location_name)}</h3>
      {area.areas.length > 0 && <AreaSelect area={area} />}
      {cabinet.has_image && (area.image ? <AreaPhoto area={area} /> : <p className="muted">טוען תמונה…</p>)}
      {area.isNewArea && (
        <Field label={`שם האזור החדש בתוך ${cabinet.name} *`} hint="הריבוע שסימנתם יישמר כאזור של המקום, ויהיה הבית של החלק.">
          <input value={area.name} maxLength={60} onChange={(e) => area.setName(e.target.value)} />
        </Field>
      )}
      <Field label="תא / מדף"><input value={area.cell} onChange={(e) => area.setCell(e.target.value)} /></Field>
      {area.willMove && <p className="muted">מה שרשום ב{placeName(home.location_id, home.location_name)} יעבור לבית החדש.</p>}
      <ErrorBox error={error} />
      <div className="actions">
        <button className="primary" disabled={busy || !area.isReady} onClick={() => run(area.save, onChange)}>שמירת הבית</button>
        <button className="danger" disabled={busy} onClick={() => run(() => api.removeHome(itemId, home.location_id), onChange)}>הסרה</button>
      </div>
    </div>
  );
}

function AreaSelect({ area: { cabinet, areas, placeId, isNewArea, canBeWhole, pick } }: { area: HomeArea }) {
  const { locations } = useSession();
  // an area inside an area is listed with the one around it
  const nameInside = (id: number) => pathTo(locations, id).map((l) => l.name).slice(pathTo(locations, cabinet.id).length).join(' › ');
  return (
    <Field label={`איפה בתוך ${cabinet.name}`}>
      <select value={isNewArea ? 'new' : placeId} onChange={(e) => pick(Number(e.target.value))}>
        {isNewArea && <option value="new">אזור חדש</option>}
        {canBeWhole && <option value={cabinet.id}>כל {cabinet.name}, בלי אזור מסוים</option>}
        <Options of={areas.map((l) => ({ id: l.id, name: nameInside(l.id) }))} />
      </select>
    </Field>
  );
}

function AreaPhoto({ area }: { area: HomeArea }) {
  const { cabinet, image, rect, shownArea, pick, draw } = area;
  const drawn = area.areas.filter((l) => l.parent_id === cabinet.id && l.image_rect);
  const markOf = useAreaMark(drawn);
  if (!area.canDraw) {
    return <LocationImage src={image} alt={cabinet.name}
      marks={drawn.map((l) => ({ key: String(l.id), rect: l.image_rect!, ...markOf(l), place: true, active: l.id === shownArea, onClick: () => pick(l.id) }))} />;
  }
  const draws = cabinet.can_edit ? 'גוררים על מקום ריק כדי לסמן אזור חדש.' : 'גוררים על מקום ריק כדי לסמן איפה החלק נמצא.';
  return (
    <div className="field">
      <RectPicker src={image!} value={rect} onChange={draw} hint={drawn.length ? `לוחצים על אזור כדי לבחור אותו, או ${draws}` : draws}
        others={drawn.map((l) => {
          const mark = markOf(l);
          return (
            <button type="button" key={l.id} title={mark.title} aria-label={mark.title} style={rectStyle(l.image_rect!)} onClick={() => pick(l.id)}
              className={'mark place' + (mark.content ? ' content' : '') + (l.id === shownArea ? ' active' : '') + (rect ? ' still' : '')}>
              {mark.label && <span dir={mark.content ? 'auto' : undefined}>{mark.label}</span>}
            </button>
          );
        })} />
    </div>
  );
}
