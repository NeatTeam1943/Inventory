import { ErrorBox, LabelOptions } from '../../../components/ui';
import { api } from '../../../lib/api';
import { AREA_LABELS, areaLabelName } from '../../../lib/labels';
import { useSession } from '../../../lib/session';
import type { AreaLabel } from '../../../lib/types';
import { useAction } from '../../../lib/useAction';

// What areas show on photos, for all permanent storage (issues 95, 97). One place can differ, in its own form.
export function AreaLabelChoice() {
  const { areaLabel, reloadLookups } = useSession();
  const { busy, error, run } = useAction();
  const choose = (label: AreaLabel) => run(() => api.setDefaultAreaLabel(label), reloadLookups);
  return (
    <>
      <h2>אזורים בתמונות</h2>
      <div className="area-label-choice">
        <label>מה כתוב על האזורים בתמונות
          <select value={areaLabel} disabled={busy} onChange={(e) => choose(e.target.value as AreaLabel)}>
            <LabelOptions values={AREA_LABELS} labels={areaLabelName} />
          </select>
        </label>
        <small className="muted">לכולם, בכל האחסון הקבוע. אפשר לשנות למקום או לאזור אחד בעריכה שלו.</small>
        <ErrorBox error={error} />
      </div>
    </>
  );
}
