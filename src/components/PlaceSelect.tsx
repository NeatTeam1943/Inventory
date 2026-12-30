import { toPickedId, type PickedId } from '../lib/forms';
import { placeName } from '../lib/placeNames';
import { byName, placeTree } from '../lib/places';
import { useSession } from '../lib/session';
import type { Location } from '../lib/types';
import { Options } from './ui';

// Choose one of `options` without one endless list: the first list has only the main
// places, and picking one that is divided opens a second, optional list of its areas
// (issue 73). An area whose outer places are not options is listed as a main place.
export function PlaceSelect({ label, empty, options, value, onChange, groupOf }: {
  label: string; empty: string; options: Location[]; value: PickedId; onChange: (id: PickedId) => void;
  groupOf?: (l: Location) => string;   // titles inside the first list
}) {
  const { locations } = useSession();
  const { main, inside, path } = placeTree(locations, options);
  const picked = value === '' ? [] : path(value);
  const mainOptions = main.map((l) => ({ id: l.id, name: placeName(l), group: groupOf?.(l) ?? '' }));
  const groups = [...new Set(mainOptions.map((o) => o.group))];
  return (
    <>
      <select value={picked[0]?.id ?? ''} onChange={(e) => onChange(toPickedId(e.target.value))} aria-label={label}>
        <option value="">{empty}</option>
        {groupOf
          ? groups.map((g) => <optgroup key={g} label={g}><Options of={mainOptions.filter((o) => o.group === g)} /></optgroup>)
          : <Options of={mainOptions} />}
      </select>
      {picked.map((p, i) => {
        const areas = inside(p.id);
        return areas.length > 0 && (
          <select key={p.id} value={picked[i + 1]?.id ?? p.id} onChange={(e) => onChange(Number(e.target.value))} aria-label={`אזור בתוך ${p.name}`}>
            <option value={p.id}>כל {p.name}</option>
            <Options of={[...areas].sort(byName)} />
          </select>
        );
      })}
    </>
  );
}
