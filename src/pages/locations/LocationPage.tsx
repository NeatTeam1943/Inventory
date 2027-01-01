import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { StockDialogView, TakeDialog, type StockDialog } from '../../components/stock';
import { BackLink, Badge, ErrorBox, Loading } from '../../components/ui';
import { fmtDate, isDue } from '../../lib/format';
import { kindLabel } from '../../lib/labels';
import { placeName } from '../../lib/placeNames';
import { areasOf } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Location } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { LocationEditor } from './editor/LocationEditor';
import { LocationActions } from './LocationActions';
import { MissingTable } from './MissingTable';
import { PlaceContents } from './PlaceContents';
import { PlacePhoto } from './PlacePhoto';
import { usePlace } from './usePlace';

/** Each place starts anew: what was in the place before it, or the area that was chosen there, is not shown for a moment. */
export function LocationPage() {
  const id = Number(useParams().id);
  return <PlacePage key={id} id={id} />;
}

function PlacePage({ id }: { id: number }) {
  const { locations, can } = useSession();
  const place = usePlace(id);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [editor, setEditor] = useState<'form' | 'areas' | 'new-area' | null>(null);
  const [params, setParams] = useSearchParams();   // ?take=1 comes from scanning this place's label
  const action = useAction();
  const loc = locations.find((l) => l.id === id);
  if (!loc) return <Loading />;

  const areas = areasOf(locations, id);
  const parent = locations.find((l) => l.id === loc.parent_id);
  const mayTake = can('inventory.move') && place.stock.length > 0;
  const setTaking = (on: boolean) => setParams(on ? { take: '1' } : {}, { replace: true });
  const closeEditor = () => setEditor(null);

  return (
    <div className="page">
      <BackLink to="/locations">חזרה לכל המקומות</BackLink>
      <div className="page-head">
        <div>
          {parent && <div className="crumb"><Link to={`/location/${parent.id}`}>{placeName(parent)}</Link> ›</div>}
          <h1>{loc.name} {!loc.active && <span className="muted">(לא פעיל)</span>}</h1>
          <PlaceFacts loc={loc} />
          {loc.description && <p>{loc.description}</p>}
        </div>
        <LocationActions loc={loc} place={place} action={action} mayTake={mayTake}
          onTake={() => setTaking(true)} onDialog={setDialog} onEdit={() => setEditor('form')} />
      </div>
      <ErrorBox error={action.error ?? place.error} />
      <div className="split">
        <section className="list-pane">
          <PlaceContents loc={loc} place={place} areas={areas} onDialog={setDialog} />
          {!place.isLoaded && !place.error && <Loading>טוען חלקים…</Loading>}
          {place.missing.length > 0 && <MissingTable rows={place.missing} action={action} onReturned={place.reload} />}
        </section>
        <PlacePhoto loc={loc} place={place} areas={areas} onMarkAreas={() => setEditor('areas')} onAddArea={() => setEditor('new-area')} />
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={place.reload} />}
      {params.has('take') && mayTake && <TakeDialog key={id} place={loc} rows={place.stock} onClose={() => setTaking(false)} onDone={place.reload} />}
      {editor === 'form' && <LocationEditor value={loc} onClose={closeEditor} />}
      {editor === 'areas' && <LocationEditor startMarking value={loc} onClose={closeEditor} />}
      {editor === 'new-area' && <LocationEditor value={{ kind: loc.kind, active: true, parent_id: id, team_id: loc.team_id, code: '' }} onClose={closeEditor} />}
    </div>
  );
}

function PlaceFacts({ loc }: { loc: Location }) {
  return (
    <div className="chips">
      <Badge>{loc.is_project ? 'פרויקט' : kindLabel[loc.kind]}</Badge>
      {loc.next_count_due && <Badge color={isDue(loc.next_count_due) ? '#c62828' : undefined}>ספירה הבאה {fmtDate(loc.next_count_due)}</Badge>}
      {loc.last_counted_at && <Badge>נספר {fmtDate(loc.last_counted_at)}</Badge>}
    </div>
  );
}
