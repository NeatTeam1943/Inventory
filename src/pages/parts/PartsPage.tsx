import { Empty, ErrorBox, Loading } from '../../components/ui';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { PartsFilters } from './PartsFilters';
import { PartsTable } from './PartsTable';
import { PhotoPane } from './PhotoPane';
import { usePartsFilter } from './usePartsFilter';
import { usePhotoSide } from './usePhotoSide';

export function PartsPage() {
  const { data: parts, error } = useLoad(() => api.summary(), [], 'summary');
  const filter = usePartsFilter(parts);
  const photo = usePhotoSide(filter);
  return (
    <div className="split">
      <section className="list-pane">
        <PartsFilters filter={filter} onPlace={photo.choosePlace} />
        <ErrorBox error={error} />
        {!parts && !error && <Loading>טוען חלקים…</Loading>}
        {parts && filter.rows.length === 0 && (
          <Empty>
            {filter.place ? 'לא נמצאו חלקים במקום הזה.' : 'לא נמצאו חלקים.'}
            {filter.teamIds.length > 0 && <> <button className="link" onClick={() => filter.setTeamIds([])}>חיפוש בכל הצוותים</button></>}
          </Empty>
        )}
        <PartsTable parts={filter.rows} selectedId={photo.selected?.id} onSelect={photo.select} />
      </section>
      <PhotoPane photo={photo} parts={parts} />
    </div>
  );
}
