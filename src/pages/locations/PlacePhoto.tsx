import { Link } from 'react-router-dom';
import { LocationImage, type Mark } from '../../components/photo/LocationImage';
import { MarksToggle } from '../../components/photo/MarksToggle';
import { areaMark } from '../../lib/areaLabels';
import { useLocationImage } from '../../lib/images';
import { useMarksHidden } from '../../lib/photoMarks';
import { useSession } from '../../lib/session';
import type { Location } from '../../lib/types';
import type { Place } from './usePlace';

/** The photo of the place, with its areas and the parts that live on it. Tapping one shows only what is in it. */
export function PlacePhoto({ loc, place, areas, onMarkAreas, onAddArea }: {
  loc: Location; place: Place; areas: Location[]; onMarkAreas: () => void; onAddArea: () => void;
}) {
  const { locations, areaLabel } = useSession();
  const image = useLocationImage(loc.id, loc.has_image);
  const marksHidden = useMarksHidden();
  const { area, setArea, part, setPart } = place;
  const areaLoc = area ? locations.find((l) => l.id === area) : undefined;
  const partsHere = place.isLoaded ? place.stock.map((s) => ({ name: s.item_name, stock_location_ids: [s.location_id] })) : undefined;
  const names = new Map([...place.stock, ...place.missing].map((s) => [s.item_id, s.item_name]));

  const areaMarks: Mark[] = areas.filter((l) => l.image_rect).map((l) => ({
    key: 'loc-' + l.id, rect: l.image_rect!, ...areaMark(locations, areaLabel, l, partsHere), place: true,
    active: area === l.id, dim: (area != null && area !== l.id) || part != null,
    onClick: () => setArea(area === l.id ? null : l.id),
  }));
  const partMarks: Mark[] = place.homes.filter((h) => h.image_rect && h.location_id === loc.id).map((h) => ({
    key: String(h.item_id), rect: h.image_rect!, label: names.get(h.item_id) ?? h.cell ?? '',
    active: part === h.item_id, dim: part != null && part !== h.item_id,
    onClick: () => setPart(part === h.item_id ? null : h.item_id),
  }));
  const marks = [...areaMarks, ...partMarks];
  const canHide = !!image && marks.length > 0;
  return (
    <section className={'image-pane' + (image !== null ? ' has-image' : '')}>
      <LocationImage src={image} exists={loc.has_image} alt={loc.name} marks={marks} quiet={marksHidden}
        onEmpty={area != null || part != null ? place.showAll : undefined} />
      {(loc.can_edit || canHide) && (
        <div className="actions">
          {loc.can_edit && image && <button data-tour="mark-areas" onClick={onMarkAreas}>סימון אזורים על התמונה</button>}
          {loc.can_edit && <button onClick={onAddArea}>+ אזור בתוך {loc.name}</button>}
          {canHide && <MarksToggle />}
        </div>
      )}
      {areas.length > 0 && (
        <small className="muted">לוחצים על אזור בתמונה כדי לראות מה יש בו. {areaLoc && <Link to={`/location/${areaLoc.id}`}>לדף של {areaLoc.name} (QR, ספירה)</Link>}</small>
      )}
    </section>
  );
}
