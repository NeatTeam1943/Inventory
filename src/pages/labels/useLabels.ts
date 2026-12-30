import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { kindLabel } from '../../lib/labels';
import { placeName, placeNameByCode } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import { nameOfTeam } from '../../lib/teams';
import type { ItemSummary, Location, Team } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export interface Label { key: string; url: string; code: string; title: string; sub: string }
export type LabelsOf = 'items' | 'locations';
/** Something that can have a label, in the list to pick from. */
export interface Choice { id: number; group: string; name: string }

const urlOf = (page: string) => `${window.location.origin}${window.location.pathname}#${page}`;

const placeChoice = (l: Location): Choice => ({ id: l.id, group: kindLabel[l.kind], name: placeName(l) });
const itemChoice = (i: ItemSummary): Choice => ({ id: i.id, group: 'חלקים', name: i.name + (i.sku ? ` · ${i.sku}` : '') });

const placeLabel = (l: Location, teams: Team[]): Label => ({
  key: 'l' + l.id, url: urlOf(`/location/${l.id}`), code: '', title: placeName(l),
  sub: [kindLabel[l.kind], nameOfTeam(teams, l.team_id)].filter(Boolean).join(' · '),
});
const itemLabel = (i: ItemSummary): Label => ({
  key: 'i' + i.id, url: urlOf(`/item/${i.id}`), code: i.sku ?? '', title: i.name,
  sub: i.home_codes.length ? 'בית: ' + i.home_codes.map(placeNameByCode).join(', ') : '',
});

/** What can be printed, what was picked, and the labels of it. The address may already say what: ?what=items&ids=1,2 */
export function useLabels() {
  const { locations, teams } = useSession();
  const [params, setParams] = useSearchParams();
  const what: LabelsOf = params.get('what') === 'items' ? 'items' : 'locations';
  const ofPlaces = what === 'locations';
  const loaded = useLoad(() => (ofPlaces ? Promise.resolve([]) : api.summary()), [what]);
  const preset = useMemo(() => new Set((params.get('ids') ?? '').split(',').filter(Boolean).map(Number)), [params]);
  const [picked, setPicked] = useState<Set<number>>(preset);
  useEffect(() => setPicked(preset), [preset]);

  const items = loaded.data ?? [];
  const pick = (ids: number[], on: boolean) => setPicked((was) => {
    const next = new Set(was);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    return next;
  });
  return {
    what, setWhat: (next: LabelsOf) => setParams({ what: next }),
    error: loaded.error,
    choices: ofPlaces ? locations.filter((l) => l.active).map(placeChoice) : items.filter((i) => i.active).map(itemChoice),
    picked, pick,
    labels: ofPlaces
      ? locations.filter((l) => picked.has(l.id)).map((l) => placeLabel(l, teams))
      : items.filter((i) => picked.has(i.id)).map(itemLabel),
  };
}
