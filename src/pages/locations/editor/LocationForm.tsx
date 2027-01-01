import { PhotoInput } from '../../../components/photo/PhotoInput';
import { PlaceSelect } from '../../../components/PlaceSelect';
import { Check, Field, LabelOptions, Options } from '../../../components/ui';
import { inheritedLabel } from '../../../lib/areaLabels';
import { orNull } from '../../../lib/forms';
import { fmtAreas } from '../../../lib/format';
import { AREA_LABELS, areaLabelName, kindLabel, KINDS } from '../../../lib/labels';
import { useSession } from '../../../lib/session';
import type { AreaLabel, Kind } from '../../../lib/types';
import { ParentPhoto } from './ParentPhoto';
import type { LocationDraft } from './useLocationDraft';
import type { PlaceInParent } from './usePlaceInParent';

export function LocationForm({ draft, around, onMark }: { draft: LocationDraft; around: PlaceInParent; onMark: () => void }) {
  const { teams, can } = useSession();
  const { place, set, parent, areas, image } = draft;
  return (
    <>
      <Field label="שם *"><input value={place.name ?? ''} onChange={(e) => set('name', e.target.value)} placeholder="למשל: ארון חשמל" autoFocus={!place.id} /></Field>
      <Field label="תיאור / הערה"><input value={place.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
      <div className="grid2">
        <Field label="סוג">
          <select value={place.kind} onChange={(e) => draft.setKind(e.target.value as Kind)}><LabelOptions values={KINDS} labels={kindLabel} /></select>
        </Field>
        <Field label="צוות אחראי">
          <select value={place.team_id ?? ''} onChange={(e) => set('team_id', e.target.value || null)}>
            {can('inventory.edit_all') && <option value="">כללי</option>}
            <Options of={teams} />
          </select>
        </Field>
        <Field label="בתוך (לא חובה)" hint={place.kind === 'storage' ? 'אחסון קבוע יכול להיות רק בתוך אחסון קבוע אחר' : undefined}>
          <PlaceSelect label="בתוך" empty="—" value={place.parent_id ?? ''} onChange={(id) => draft.setParent(orNull(id))} options={around.options} />
        </Field>
        <Field label="ספירה כל (ימים)">
          <input type="number" min="1" value={place.count_interval_days ?? ''} onChange={(e) => set('count_interval_days', e.target.value ? Number(e.target.value) : null)} />
        </Field>
      </div>
      <div className="field">   {/* not a <label>: it holds two buttons */}
        <span>תמונה של המקום</span>
        <div className="photo-field">
          {image ? <img src={image} alt="" /> : <div className="noimg small">{image === undefined ? 'טוען…' : 'אין'}</div>}
          <div className="photo-buttons">
            <PhotoInput pickLabel={image ? 'החלפת תמונה' : 'בחירת תמונה'} onPhoto={draft.setPhoto} />
          </div>
        </div>
      </div>
      {image && (
        <div className="field">
          <span>אזורים בתוך המקום (מדפים, מגירות…)</span>
          <div className="areas-summary">
            <button type="button" onClick={onMark}>סימון אזורים על התמונה</button>
            {areas.length > 0 && <small>{fmtAreas(areas.length)}</small>}
          </div>
        </div>
      )}
      {parent && <ParentPhoto parent={parent} draft={draft} around={around} />}
      {(parent || draft.hadAreas) && <AreaLabelField draft={draft} />}
      {place.kind === 'temporary' && (
        <Check checked={!!place.is_project} onChange={(on) => set('is_project', on)}>פרויקט (נשאר ברשימות גם כשהוא ריק)</Check>
      )}
      <Check checked={place.active ?? true} onChange={(on) => set('active', on)}>פעיל (מופיע ברשימות)</Check>
    </>
  );
}

/** What is written on this place, and on the areas inside it, on photos. */
function AreaLabelField({ draft: { place, set, parent, hadAreas } }: { draft: LocationDraft }) {
  const { locations, areaLabel } = useSession();
  const inherited = inheritedLabel(locations, areaLabel, parent?.id ?? null, place.kind);   // without a choice of its own
  return (
    <Field label={parent ? 'מה כתוב על האזור בתמונה' : 'מה כתוב על האזורים בתמונה'} hint={parent && hadAreas ? 'גם על האזורים שבתוכו' : undefined}>
      <select value={place.area_label ?? ''} onChange={(e) => set('area_label', (e.target.value || null) as AreaLabel | null)}>
        <option value="">{parent ? `כמו ${parent.name}` : 'ברירת המחדל'} ({areaLabelName[inherited]})</option>
        <LabelOptions values={AREA_LABELS} labels={areaLabelName} />
      </select>
    </Field>
  );
}
