import { Link } from 'react-router-dom';
import { LocationImage, type Mark } from '../../components/photo/LocationImage';
import { Empty } from '../../components/ui';
import { placeName } from '../../lib/placeNames';
import type { Item, ItemHome } from '../../lib/types';
import type { ShownPlace } from './useShownPlace';

export const IMAGE_ID = 'item-image';

/** One place of the part, on a photo: a home of it, or where some of it is now. */
export function ItemPlace({ item, homes, shown }: { item: Item; homes: ItemHome[]; shown: ShownPlace }) {
  const { place, home, view, image } = shown;
  return (
    <>
      <h2 id={IMAGE_ID}>
        {place ? <>{home ? 'המקום הקבוע: ' : 'נמצא עכשיו ב'}<Link to={`/location/${place.id}`}>{placeName(place)}</Link></> : 'המקום הקבוע'}
      </h2>
      {homes.length > 1 && (
        <div className="chips">
          {homes.map((h) => (
            <button key={h.location_id} className={h.location_id === shown.id ? 'chip on' : 'chip'} onClick={() => shown.show(h.location_id)}>{placeName(h.location_id, h.location_name)}</button>
          ))}
        </div>
      )}
      {place ? (
        <>
          <p className="muted">
            {home?.cell && <>תא: {home.cell} · </>}
            {image && !view?.area && home?.image_rect && <>הריבוע המסומן בתמונה הוא המקום של <bdi>{item.name}</bdi>. </>}
            <Link to={`/location/${place.id}`}>כל מה שיש ב{placeName(place)}</Link>
          </p>
          <LocationImage src={image} exists={!!view} alt={view?.place.name ?? place.name} marks={markOf(item, shown)} />
        </>
      ) : <Empty>לחלק הזה עוד אין בית קבוע.{item.can_edit && <> <Link to={`/item/${item.id}/edit`}>הוספת בית</Link></>}</Empty>}
    </>
  );
}

/** The area on the photo that has the part, or the square that was marked for the part itself. */
function markOf(item: Item, { view, home }: ShownPlace): Mark[] {
  if (view?.area) return view.area.image_rect ? [{ key: 'a', rect: view.area.image_rect, label: view.area.name, place: true, active: true }] : [];
  return home?.image_rect ? [{ key: 'h', rect: home.image_rect, label: item.name, active: true }] : [];
}
