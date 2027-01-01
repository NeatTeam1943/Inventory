import { useId, useState } from 'react';
import { Field } from '../../components/ui';
import { api } from '../../lib/api';
import { fieldsOf, nameFrom } from '../../lib/itemTemplates';
import type { ItemTemplate } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import type { SetField } from './useItemDraft';

/** Starts a new part from a template: a few short fields that write its name, always the same way (issue 141).
 *  The template stays for the next part ("save and another one"); `visit` tells that a new one started. */
export function TemplatePicker({ visit, set }: { visit: string; set: SetField }) {
  const { data } = useLoad(() => api.itemTemplates(), [], 'item-templates');
  const [picked, setPicked] = useState<number | null>(null);
  const templates = (data ?? []).filter((t) => t.active);
  const template = templates.find((t) => t.id === picked);
  if (templates.length === 0) return null;

  const pick = (t: ItemTemplate) => {
    if (t.id === picked) { setPicked(null); return; }
    setPicked(t.id);
    set('name', t.name);
    if (t.item_type_id) set('item_type_id', t.item_type_id);
  };
  return (
    <div className="field" role="group" aria-label="תבנית">
      <span>להתחיל מתבנית (לא חובה)</span>
      <div className="chips">
        {templates.map((t) => <button type="button" key={t.id} aria-pressed={t.id === picked} className={t.id === picked ? 'chip on' : 'chip'} onClick={() => pick(t)}>{t.name}</button>)}
      </div>
      {template && <TemplateFields key={`${template.id} ${visit}`} template={template} onName={(name) => set('name', name)} />}
    </div>
  );
}

function TemplateFields({ template, onName }: { template: ItemTemplate; onName: (name: string) => void }) {
  const [values, setValues] = useState<string[]>([]);
  const id = useId();
  const fields = fieldsOf(template);
  if (fields.length === 0) return null;
  const fill = (at: number, value: string) => {
    const next = fields.map((_, i) => (i === at ? value : values[i] ?? ''));
    setValues(next);
    onName(nameFrom(template, next));
  };
  return (
    <div className="new-part">
      <div className="grid2">
        {fields.map((f, i) => (
          <Field key={i} label={f.label}>
            <input list={f.options.length ? `${id}${i}` : undefined} value={values[i] ?? ''} onChange={(e) => fill(i, e.target.value)}
              placeholder={f.options.slice(0, 3).join(', ')} />
            {f.options.length > 0 && <datalist id={`${id}${i}`}>{f.options.map((o) => <option key={o} value={o} />)}</datalist>}
          </Field>
        ))}
      </div>
      <small className="muted">השם נכתב לבד לפי מה שממלאים כאן. אפשר לשנות אותו למטה.</small>
    </div>
  );
}
