import { useId } from 'react';
import { useSession } from '../lib/session';
import { useAreaMark } from '../lib/areaLabels';
import { useLocationImage } from '../lib/images';
import { kindLabel } from '../lib/labels';
import { canHold, choices, pathTo } from '../lib/places';
import type { Kind } from '../lib/types';
import { LocationImage } from './LocationImage';

// Pick a place in steps: first the cabinet, then, if wanted, the area inside it, from a
// list or on the photo (issue 66). `value` may be an excluded place on the way to one of
// its areas, so the window checks canHold() with the same `exclude` before saving.
export function PlacePicker({ label, value, onChange, kinds = ['temporary', 'storage', 'competition'], exclude = [], homes = [] }: {
  label: string; value: number | ''; onChange: (id: number | '') => void;
  kinds?: Kind[]; exclude?: number[]; homes?: number[];
}) {
  const { locations } = useSession();
  const id = useId();
  const outer = choices(locations, null, exclude).filter((l) => kinds.includes(l.kind));
  const path = pathTo(locations, value === '' ? null : value);
  const steps = path.map((place, i) => ({ place, next: path[i + 1], inner: choices(locations, place.id, exclude).filter((l) => kinds.includes(l.kind)) }))
    .filter((s) => s.inner.length > 0);
  const last = steps[steps.length - 1];
  const image = useLocationImage(last?.place.id, last?.place.has_image);
  const drawn = (last?.inner ?? []).filter((c) => c.image_rect);
  const mark = useAreaMark(drawn);
  const marks = drawn.map((c) => ({
    key: String(c.id), rect: c.image_rect!, ...mark(c), place: true, active: last.next?.id === c.id, onClick: () => onChange(c.id),
  }));
  const home = (l: { id: number }) => (homes.includes(l.id) ? ' (הבית)' : '');

  return (
    <>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <select id={id} value={path[0]?.id ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}>
          <option value="">בחירה…</option>
          {kinds.map((k) => (
            <optgroup key={k} label={kindLabel[k]}>
              {outer.filter((l) => l.kind === k).map((l) => <option key={l.id} value={l.id}>{l.name}{home(l)}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {steps.map(({ place, next, inner }) => {
        const whole = canHold(locations, place.id, exclude);   // the area is optional
        return (
          <div className="field" key={place.id}>
            <span>איפה בתוך {place.name}{whole && ' (לא חובה)'}</span>
            <select value={next?.id ?? place.id} onChange={(e) => onChange(Number(e.target.value))} aria-label={`אזור בתוך ${place.name}`}>
              <option value={place.id}>{whole ? `כל ${place.name}, בלי אזור מסוים${home(place)}` : 'בחירת אזור…'}</option>
              {inner.map((c) => <option key={c.id} value={c.id}>{c.name}{home(c)}</option>)}
            </select>
            {!whole && !next && <small>צריך לבחור אזור{place === last.place && image && marks.length > 0 ? ', מהרשימה או מהתמונה' : ''}</small>}
          </div>
        );
      })}
      {image && marks.length > 0 && <div className="place-photo"><LocationImage src={image} alt={last.place.name} marks={marks} /></div>}
    </>
  );
}
