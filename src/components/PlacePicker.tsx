import { useId } from 'react';
import { useAreaMark } from '../lib/areaLabels';
import { orNull, toPickedId, type PickedId } from '../lib/forms';
import { useLocationImage } from '../lib/images';
import { kindLabel } from '../lib/labels';
import { canHold, choices, pathTo } from '../lib/places';
import { useSession } from '../lib/session';
import type { Kind, Location } from '../lib/types';
import { LocationImage } from './photo/LocationImage';
import { Options } from './ui';

// Pick a place in steps: first the cabinet, then, if wanted, the area inside it, from a
// list or on the photo (issue 66). `value` may be an excluded place on the way to one of
// its areas, so the window checks canHold() with the same `exclude` before saving.
export function PlacePicker({ label, value, onChange, kinds = ['temporary', 'storage', 'competition'], exclude = [], homes = [] }: {
  label: string; value: PickedId; onChange: (id: PickedId) => void;
  kinds?: Kind[]; exclude?: number[]; homes?: number[];
}) {
  const { locations } = useSession();
  const id = useId();
  const choicesIn = (parent: number | null) => choices(locations, parent, exclude).filter((l) => kinds.includes(l.kind));
  const outer = choicesIn(null);
  const path = pathTo(locations, orNull(value));
  const steps = path.map((place, i) => ({ place, next: path[i + 1], inner: choicesIn(place.id) }))
    .filter((s) => s.inner.length > 0);
  // the innermost photo with areas marked on it: a shelf without one stays lit on its cabinet's photo (issue 143)
  const drawnIn = (s: (typeof steps)[number]) => s.inner.filter((c) => c.image_rect);
  const pictured = [...steps].reverse().find((s) => s.place.has_image && drawnIn(s).length > 0);
  const image = useLocationImage(pictured?.place.id, pictured?.place.has_image);
  const drawn = pictured ? drawnIn(pictured) : [];
  const mark = useAreaMark(drawn);
  const marks = drawn.map((c) => ({
    key: String(c.id), rect: c.image_rect!, ...mark(c), place: true, active: pictured?.next?.id === c.id, onClick: () => onChange(c.id),
  }));
  const nameOf = (l: Location, name = l.name) => name + (homes.includes(l.id) ? ' (הבית)' : '');
  const named = (places: Location[]) => places.map((l) => ({ id: l.id, name: nameOf(l) }));

  return (
    <>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <select id={id} value={path[0]?.id ?? ''} onChange={(e) => onChange(toPickedId(e.target.value))}>
          <option value="">בחירה…</option>
          {kinds.map((k) => (
            <optgroup key={k} label={kindLabel[k]}>
              <Options of={named(outer.filter((l) => l.kind === k))} />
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
              <option value={place.id}>{whole ? nameOf(place, `כל ${place.name}, בלי אזור מסוים`) : 'בחירת אזור…'}</option>
              <Options of={named(inner)} />
            </select>
            {!whole && !next && <small>צריך לבחור אזור{place === pictured?.place && image ? ', מהרשימה או מהתמונה' : ''}</small>}
          </div>
        );
      })}
      {image && pictured && <div className="place-photo"><LocationImage src={image} alt={pictured.place.name} marks={marks} /></div>}
    </>
  );
}
