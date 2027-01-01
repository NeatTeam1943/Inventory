import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Empty } from '../../components/ui';
import { fmtPieces } from '../../lib/format';
import { kindLabel, KINDS } from '../../lib/labels';
import { byName, withInner } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Location } from '../../lib/types';
import { LocationEditor } from './editor/LocationEditor';
import { PlaceCard, type PlacesTree } from './PlaceCard';

export function LocationsPage() {
  const { locations, can, followPlaces } = useSession();
  useEffect(followPlaces, [followPlaces]);   // the amounts, also after a tick in a checklist or a move on a part's page
  const [showInactive, setShowInactive] = useState(false);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<number[]>([]);
  const mayCreate = can('inventory.edit_team') || can('inventory.edit_all');
  const list = locations.filter((l) => showInactive || l.active);
  // places inside another place are shown on their parent's card, not as cards of their own
  const shownIds = new Set(list.map((l) => l.id));
  const main = list.filter((l) => !l.parent_id || !shownIds.has(l.parent_id));
  const tree: PlacesTree = {
    areasIn: (id) => list.filter((l) => l.parent_id === id).sort(byName),
    piecesIn: (place) => fmtPieces(totalIn(locations, place)),
    isOpen: (id) => open.includes(id),
    toggle: (id) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id])),
  };
  return (
    <div className="page">
      <div className="page-head">
        <h1>מקומות</h1>
        <div className="actions">
          <Check checked={showInactive} onChange={setShowInactive}>גם לא פעילים</Check>
          <Link className="button" to="/labels">תוויות QR</Link>
          {mayCreate && <button className="primary" data-tour="new-place" onClick={() => setCreating(true)}>+ מקום חדש</button>}
        </div>
      </div>
      {KINDS.map((kind) => {
        const places = main.filter((l) => l.kind === kind);
        return (
          <section key={kind}>
            <h2>{kindLabel[kind]}</h2>
            <div className="cards">
              {places.map((l) => <PlaceCard key={l.id} place={l} tree={tree} />)}
              {places.length === 0 && <Empty>אין.</Empty>}
            </div>
          </section>
        );
      })}
      {creating && <LocationEditor value={{ kind: 'storage', active: true }} onClose={() => setCreating(false)} />}
    </div>
  );
}

/** How much is in a place and in every area inside it. */
function totalIn(all: Location[], place: Location): number {
  const inside = withInner(all, place.id);
  return all.filter((l) => inside.has(l.id)).reduce((sum, l) => sum + Number(l.total_quantity ?? 0), 0);
}
