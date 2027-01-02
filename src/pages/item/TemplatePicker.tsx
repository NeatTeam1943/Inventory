import { TemplateFields } from '../../components/TemplateFields';
import type { PickedTemplate } from './useItemTemplate';

/** Starts a new part from a template: a few short fields that write its name. */
export function TemplatePicker({ templates, picked, pick, values, fill }: PickedTemplate) {
  if (templates.length === 0) return null;
  return (
    <div className="field" role="group" aria-label="תבנית">
      <span>להתחיל מתבנית (לא חובה)</span>
      <div className="chips">
        {templates.map((t) => <button type="button" key={t.id} aria-pressed={t === picked} className={t === picked ? 'chip on' : 'chip'} onClick={() => pick(t)}>{t.name}</button>)}
      </div>
      {picked && picked.fields.length > 0 && (
        <div className="new-part">
          <TemplateFields key={picked.id} fields={picked.fields} values={values} onChange={fill} />
          <small className="muted">השם נכתב לבד לפי מה שממלאים כאן. אפשר לשנות אותו למטה.</small>
        </div>
      )}
    </div>
  );
}
