import { Link, useNavigate } from 'react-router-dom';
import { PhotoInput } from '../../components/photo/PhotoInput';
import type { StockDialog } from '../../components/stock';
import { MoreActions } from '../../components/ui';
import { api } from '../../lib/api';
import { ask } from '../../lib/ask';
import { saveLocationPhoto } from '../../lib/images';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import type { Location } from '../../lib/types';
import type { Action } from '../../lib/useAction';
import type { Place } from './usePlace';

/** The buttons of a place's page: the ones people need here first, the rest behind "⋯ עוד" on a phone. */
export function LocationActions({ loc, place, action, mayTake, onTake, onDialog, onEdit }: {
  loc: Location; place: Place; action: Action; mayTake: boolean;
  onTake: () => void; onDialog: (d: StockDialog) => void; onEdit: () => void;
}) {
  const { can, reloadLookups } = useSession();
  const nav = useNavigate();
  const { busy, run } = action;
  const { id } = loc;
  const mayMove = can('inventory.move'), mayAdjust = can('inventory.adjust');
  const mayCreate = can('inventory.edit_team') || can('inventory.edit_all');
  const isStorage = loc.kind === 'storage';
  const target = place.area ?? id;   // the area that is open, or the whole place
  const awayCount = place.awayHere.length;

  const returnAll = async () => { for (const at of new Set(place.awayHere.map((s) => s.location_id))) await api.returnLocationHome(at); };
  const returnWithList = async () => { nav(`/packing/${await api.createReturnList(id)}`); };
  const uploadPhoto = async (file: File) => { await saveLocationPhoto(id, file); await reloadLookups(); };
  const deletePlace = async () => { await api.deleteLocation(id); await reloadLookups(); nav('/locations'); };
  const addNew = () => onDialog({ kind: 'add', itemId: null, homes: [], locationId: target });

  return (
    <div className="actions">
      {isStorage && mayTake && <button className="primary" data-tour="take" onClick={onTake}>לקחת מכאן</button>}
      {mayMove && awayCount > 0 && (
        <button className={isStorage ? '' : 'primary'} data-tour="return-all" disabled={busy}
          onClick={async () => await ask({ title: 'להחזיר כל מה שכאן לבית שלו?', yes: 'להחזיר הכל' }) && run(returnAll, place.reload)}>
          להחזיר הכל למקום ({awayCount})
        </button>
      )}
      {loc.kind === 'temporary' && mayMove && awayCount > 0 && <button disabled={busy} onClick={() => run(returnWithList)}>החזרה עם צ׳קליסט</button>}
      {!isStorage && mayMove && (
        <button onClick={() => onDialog({ kind: 'bring', locationId: target, locationName: placeName(target) })}>+ העברת חלק לכאן</button>
      )}
      {isStorage && mayAdjust && <button onClick={addNew}>+ הכנסת חלק לכאן</button>}
      <MoreActions>
        {isStorage && mayCreate && <Link className="button" to={`/item/new?home=${target}`}>+ חלק חדש שגר כאן</Link>}
        {!isStorage && mayAdjust && <button onClick={addNew}>הוספת מלאי חדש לכאן</button>}
        {mayTake && <button onClick={() => onDialog({ kind: 'moveAll', locationId: id, locationName: loc.name })}>להעביר הכל ל…</button>}
        {mayAdjust && <button disabled={busy} onClick={() => run(() => api.markCounted(id), place.reload)}>סיימנו לספור</button>}
        <Link className="button" to={`/labels?ids=${id}`}>תווית QR</Link>
        {loc.can_edit && <button onClick={onEdit}>עריכה</button>}
        {loc.can_edit && <PhotoInput pickLabel="בחירת תמונה" disabled={busy} onPhoto={(file) => run(() => uploadPhoto(file))} />}
        {can('inventory.manage') && (
          <button className="danger" onClick={async () => await ask({ title: deleteQuestion(loc, place.size - 1), yes: 'מחיקה', danger: true }) && run(deletePlace)}>מחיקה</button>
        )}
      </MoreActions>
    </div>
  );
}

const deleteQuestion = (loc: Location, areas: number) =>
  areas === 0 ? 'למחוק את המקום?' : `למחוק את ${loc.name} ואת ${areas === 1 ? 'האזור' : `${areas} האזורים`} שבתוכו?`;
