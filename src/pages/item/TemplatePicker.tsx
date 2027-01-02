import { TemplateFields } from '../../components/TemplateFields';
import { Field, Options } from '../../components/ui';
import type { PickedTemplate } from './useItemTemplate';

/** Starts a new part from a template: a few short fields that write its name. */
export function TemplatePicker({ templates, picked, pick, values, fill }: PickedTemplate) {
  if (templates.length === 0) return null;
  return (
    <>
      <Field label="להתחיל מתבנית (לא חובה)">
        <select value={picked?.id ?? ''} onChange={(e) => pick(templates.find((t) => t.id === Number(e.target.value)))}>
          <option value="">בלי תבנית</option>
          <Options of={templates} />
        </select>
      </Field>
      {picked && picked.fields.length > 0 && (
        <div className="new-part">
          <TemplateFields key={picked.id} fields={picked.fields} values={values} onChange={fill} />
          <small className="muted">השם נכתב לבד לפי מה שממלאים כאן. אפשר לשנות אותו למטה.</small>
        </div>
      )}
    </>
  );
}
