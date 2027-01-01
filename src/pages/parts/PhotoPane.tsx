import { Link, useNavigate } from 'react-router-dom';
import { ItemPhoto } from '../../components/photo/ItemPhoto';
import { LocationImage, type Mark } from '../../components/photo/LocationImage';
import { MarksToggle } from '../../components/photo/MarksToggle';
import { PlaceSelect } from '../../components/PlaceSelect';
import { Badge, Empty, Weight } from '../../components/ui';
import { areaMark } from '../../lib/areaLabels';
import { fmtQty } from '../../lib/format';
import { useMarksHidden } from '../../lib/photoMarks';
import { placeName } from '../../lib/placeNames';
import { pathTo } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { ItemSummary, Stock } from '../../lib/types';
import type { PhotoSide } from './usePhotoSide';

/** The side of the parts page that shows where things are, on the photo of their place. */
export function PhotoPane({ photo, parts }: { photo: PhotoSide; parts?: ItemSummary[] }) {
  const { locations } = useSession();
  const { placeId, outer, goOut, selected, view } = photo;
  const place = locations.find((l) => l.id === placeId);
  const marksHidden = useMarksHidden();
  // cabinets and their areas, and also the place that is open now (a robot, for example)
  const open = new Set(pathTo(locations, placeId).map((l) => l.id));
  const options = locations.filter((l) => (l.kind === 'storage' && l.active) || open.has(l.id));
  const marks = [...useAreaMarks(photo, parts), ...usePartMarks(photo, parts)];
  return (
    <section className="image-pane hide-sm">
      <div className="toolbar">
        <PlaceSelect label="ארון" empty="בחירת ארון…" options={options} value={placeId ?? ''} onChange={photo.choosePlace} />
        {place && <Link className="nowrap" to={`/location/${place.id}`}>לדף המקום</Link>}
      </div>
      {outer && <button className="go-out" onClick={goOut}>→ חזרה לכל האזורים ב{outer.name}</button>}
      {selected && <SelectedPart part={selected} photo={photo} />}
      {place
        ? <LocationImage src={photo.image} exists={!!view} alt={view?.place.name ?? place.name} onEmpty={outer && goOut} marks={marks} quiet={marksHidden} />
        : <Empty>בוחרים חלק מהרשימה או ארון כדי לראות איפה הדברים נמצאים.</Empty>}
      {photo.image && marks.length > 0 && <div className="actions"><MarksToggle /></div>}
    </section>
  );
}

/** The whole cabinet: all its areas, to open one. Inside an area: only that one. */
function useAreaMarks({ view, selected, choosePlace }: PhotoSide, parts?: ItemSummary[]): Mark[] {
  const { locations, areaLabel } = useSession();
  const area = view?.area;
  return locations.filter((l) => l.image_rect && (area ? l.id === area.id : l.active && l.parent_id === view?.place.id)).map((l) => ({
    key: 'loc-' + l.id, rect: l.image_rect!, ...areaMark(locations, areaLabel, l, parts), place: true,
    active: !!area, dim: !area && !!selected,
    onClick: () => choosePlace(l.id),
  }));
}

function usePartMarks({ view, selected, homes }: PhotoSide, parts?: ItemSummary[]): Mark[] {
  const nav = useNavigate();
  const area = view?.area;
  return homes.filter((h) => h.image_rect && h.location_id === view?.place.id).map((h) => ({
    key: String(h.item_id), rect: h.image_rect!, label: parts?.find((p) => p.id === h.item_id)?.name ?? '',
    active: !area && selected?.id === h.item_id, dim: !!area || (!!selected && selected.id !== h.item_id),
    onClick: () => nav(`/item/${h.item_id}`),
  }));
}

function SelectedPart({ part, photo }: { part: ItemSummary; photo: PhotoSide }) {
  return (
    <div className="card">
      <ItemPhoto key={part.id} itemId={part.id} name={part.name} small />
      <strong><Link to={`/item/${part.id}`}>{part.name}</Link></strong>
      <table className="parts plain">
        <tbody>
          {photo.selectedStock.map((s) => <StockRow key={s.id} stock={s} isShown={s.location_id === photo.placeId} onShow={photo.showPlace} />)}
        </tbody>
      </table>
    </div>
  );
}

function StockRow({ stock: s, isShown, onShow }: { stock: Stock; isShown: boolean; onShow: (placeId: number | null) => void }) {
  return (
    <tr className={isShown ? 'sel' : ''} onClick={() => onShow(s.location_id)} style={{ cursor: 'pointer' }}>
      <td>
        <button className="link" title="הצגה בתמונה">{placeName(s.location_id, s.location_name)}</button>
        {s.is_away && s.home_location_id && (
          <span className="muted"> (שייך ל<button className="link" title="הצגה בתמונה" onClick={(e) => { e.stopPropagation(); onShow(s.home_location_id); }}>{placeName(s.home_location_id)}</button>)</span>
        )}
      </td>
      <td>{fmtQty(s.quantity)}<Weight quantity={s.quantity} unitWeight={s.unit_weight_g} /></td>
      <td><Badge color={s.state_color}>{s.state_name}</Badge></td>
      <td className="muted">{s.notes}</td>
    </tr>
  );
}
