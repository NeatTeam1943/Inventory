import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { fmtAreas, isDue } from '../../lib/format';
import { useSession } from '../../lib/session';
import { nameOfTeam } from '../../lib/teams';
import type { Location } from '../../lib/types';

/** What the cards of the places list share: what is in each place, and which of them are open. */
export interface PlacesTree {
  areasIn: (id: number) => Location[];
  piecesIn: (place: Location) => string;
  isOpen: (id: number) => boolean;
  toggle: (id: number) => void;
}

/** A main place: one card, and under it the areas inside it when they are open (issue 92). */
export function PlaceCard({ place, tree }: { place: Location; tree: PlacesTree }) {
  const { teams } = useSession();
  return (
    <>
      <div className={'loc-card' + (place.active ? '' : ' inactive')}>
        {place.thumb ? <img src={place.thumb} alt="" loading="lazy" /> : <div className="noimg small">{place.name.slice(0, 2)}</div>}
        <div>
          <Link className="card-link" to={`/location/${place.id}`}><strong>{place.name}</strong></Link>
          <div className="muted">
            {tree.piecesIn(place)}
            {place.team_id && <> · {nameOfTeam(teams, place.team_id)}</>}
            {isDue(place.next_count_due) && <span className="warn"> · צריך ספירה</span>}
          </div>
          <AreasButton place={place} tree={tree} />
        </div>
      </div>
      <AreasPanel place={place} tree={tree} />
    </>
  );
}

function AreasButton({ place, tree }: { place: Location; tree: PlacesTree }) {
  const count = tree.areasIn(place.id).length;
  if (count === 0) return null;
  return (
    <button type="button" className="areas-toggle" aria-expanded={tree.isOpen(place.id)} aria-label={`${fmtAreas(count)} בתוך ${place.name}`} onClick={() => tree.toggle(place.id)}>
      {fmtAreas(count)}
    </button>
  );
}

function AreasPanel({ place, tree }: { place: Location; tree: PlacesTree }) {
  const areas = tree.areasIn(place.id);
  if (!tree.isOpen(place.id) || areas.length === 0) return null;
  return (
    <div className="areas-panel" role="group" aria-label={`אזורים בתוך ${place.name}`}>
      <div className="muted">בתוך {place.name}</div>
      <div className="areas-list">
        {areas.map((area) => (
          <Fragment key={area.id}>
            <div className={'area-row' + (area.active ? '' : ' inactive')}>
              <Link to={`/location/${area.id}`}><strong>{area.name}</strong> <span className="muted">{tree.piecesIn(area)}</span></Link>
              <AreasButton place={area} tree={tree} />
            </div>
            <AreasPanel place={area} tree={tree} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}
