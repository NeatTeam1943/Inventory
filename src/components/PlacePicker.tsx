import { useId } from 'react';
import { useSession } from '../lib/session';
import { useLocationImage } from '../lib/images';
import { kindLabel } from '../lib/labels';
import { choices, pathTo } from '../lib/places';
import type { Kind } from '../lib/types';
import { LocationImage } from './LocationImage';

// Pick a place in steps: first the cabinet, then the area inside it, from a list or on
// the photo (issue 66). `value` may be a cabinet whose area was not picked yet, so the
// window checks canHold() before saving.
export function PlacePicker({ label, value, onChange, kinds = ['temporary', 'storage', 'competition'], exclude = [], homes = [] }: {
  label: string; value: number | ''; onChange: (id: number | '') => void;
  kinds?: Kind[]; exclude?: number[]; homes?: number[];
}) {
  const { locations } = useSession();
  const id = useId();
  const outer = choices(locations, null, exclude, homes).filter((l) => kinds.includes(l.kind));
  const path = pathTo(locations, value === '' ? null : value);
  const steps = path.map((place, i) => ({ place, next: path[i + 1], inner: choices(locations, place.id, exclude, homes) }))
    .filter((s) => s.inner.length > 0);
  const last = steps[steps.length - 1];
  const image = useLocationImage(last?.place.id, last?.place.has_image);
  const marks = (last?.inner ?? []).filter((c) => c.image_rect).map((c) => ({
    key: String(c.id), rect: c.image_rect!, label: c.name, place: true, active: last.next?.id === c.id, onClick: () => onChange(c.id),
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
        // straight into the outer place: robots and boxes, or when it is the part's own home
        const straight = !exclude.includes(place.id) && (place.kind !== 'storage' || homes.includes(place.id));
        return (
          <div className="field" key={place.id} role="group" aria-label={`איפה בתוך ${place.name}`}>
            <span>איפה בתוך {place.name}</span>
            <div className="chips">
              {straight && <button type="button" className={next ? 'chip' : 'chip on'} aria-pressed={!next} onClick={() => onChange(place.id)}>בלי אזור{home(place)}</button>}
              {inner.map((c) => (
                <button type="button" key={c.id} className={next?.id === c.id ? 'chip on' : 'chip'} aria-pressed={next?.id === c.id} onClick={() => onChange(c.id)}>{c.name}{home(c)}</button>
              ))}
            </div>
            {!straight && !next && <small>צריך לבחור אזור{place === last.place && image && marks.length > 0 ? ', מהרשימה או מהתמונה' : ''}</small>}
          </div>
        );
      })}
      {image && marks.length > 0 && <div className="place-photo"><LocationImage src={image} alt={last.place.name} marks={marks} /></div>}
    </>
  );
}
