import { placeName } from '../lib/labels';
import { byName, placeTree } from '../lib/places';
import type { Location } from '../lib/types';
import { useSession } from '../lib/session';

// Choose one of `options` without one endless list: the first list has only the main
// places, and picking one that is divided opens a second, optional list of its areas
// (issue 73). An area whose outer places are not options is listed as a main place.
export function PlaceSelect({ label, empty, options, value, onChange, groupOf }: {
  label: string; empty: string; options: Location[]; value: number | ''; onChange: (id: number | '') => void;
  groupOf?: (l: Location) => string;   // titles inside the first list
}) {
  const { locations } = useSession();
  const { main, inside, path } = placeTree(locations, options);
  const picked = value === '' ? [] : path(value);
  const option = (l: Location, name: string) => <option key={l.id} value={l.id}>{name}</option>;
  const groups = groupOf ? [...new Set(main.map(groupOf))] : [];
  return (
    <>
      <select value={picked[0]?.id ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')} aria-label={label}>
        <option value="">{empty}</option>
        {groupOf
          ? groups.map((g) => <optgroup key={g} label={g}>{main.filter((l) => groupOf(l) === g).map((l) => option(l, placeName(l)))}</optgroup>)
          : main.map((l) => option(l, placeName(l)))}
      </select>
      {picked.map((p, i) => {
        const areas = inside(p.id);
        return areas.length > 0 && (
          <select key={p.id} value={picked[i + 1]?.id ?? p.id} onChange={(e) => onChange(Number(e.target.value))} aria-label={`אזור בתוך ${p.name}`}>
            <option value={p.id}>כל {p.name}</option>
            {[...areas].sort(byName).map((l) => option(l, l.name))}
          </select>
        );
      })}
    </>
  );
}
