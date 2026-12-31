import { Link } from 'react-router-dom';
import { MultiSelect } from '../../components/MultiSelect';
import { PlaceSelect } from '../../components/PlaceSelect';
import { Check, LabelOptions, Options } from '../../components/ui';
import type { PickedId } from '../../lib/forms';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import { GENERAL } from '../../lib/teams';
import { PART_STATUSES, partStatusLabel, type PartStatus } from './partStatus';
import type { PartsFilter } from './usePartsFilter';

export function PartsFilters({ filter, onPlace }: { filter: PartsFilter; onPlace: (id: PickedId) => void }) {
  const { teams, itemTypes, locations, can } = useSession();
  return (
    <div className="list-head">
      <div className="toolbar">
        <input className="search" placeholder="חיפוש חלק או מק״ט…" value={filter.search} onChange={(e) => filter.setSearch(e.target.value)} />
        {(can('inventory.edit_team') || can('inventory.edit_all')) && <Link className="button primary" data-tour="new-item" to="/item/new">+ חלק חדש</Link>}
      </div>
      <div className="filters">
        <select value={filter.type} onChange={(e) => filter.setType(e.target.value)} aria-label="סוג חלק">
          <option value="">כל הסוגים</option>
          <Options of={itemTypes} />
        </select>
        <PlaceSelect label="מיקום" empty="כל המקומות" options={locations.filter((l) => l.active)} value={filter.place} onChange={onPlace} />
        <MultiSelect label="תחום אחריות" all="כל הצוותים" value={filter.teamIds} onChange={filter.setTeamIds} options={[...teams, { id: GENERAL, name: 'כללי' }]} />
        <select value={filter.status} onChange={(e) => filter.setStatus(e.target.value as PartStatus | '')} aria-label="סטטוס">
          <option value="">כל הסטטוסים</option>
          <LabelOptions values={PART_STATUSES} labels={partStatusLabel} />
        </select>
        {(filter.dueCount > 0 || filter.toCount) && <Check checked={filter.toCount} onChange={filter.setToCount}>צריך ספירה ({filter.dueCount})</Check>}
        <Check className="hide-sm" checked={filter.showInactive} onChange={filter.setShowInactive}>גם לא פעילים</Check>
      </div>
      {filter.place && (
        <div className="only-here">
          רק מה שנמצא ב: <strong>{placeName(filter.place)}</strong> <button className="link" onClick={() => filter.setPlace('')}>הצגת כל החלקים</button>
        </div>
      )}
    </div>
  );
}
