import { useRef, useState } from 'react';
import { TemplateFields } from '../../../components/TemplateFields';
import { ActionModal, Check, Field, Options } from '../../../components/ui';
import { api } from '../../../lib/api';
import { ask } from '../../../lib/ask';
import { blankField, moved, nameFrom, problemIn } from '../../../lib/itemTemplates';
import { useSession } from '../../../lib/session';
import type { ItemTemplate, TemplateField } from '../../../lib/types';
import { FieldEditor } from './FieldEditor';

export type TemplateDraft = Omit<ItemTemplate, 'id' | 'sort'> & { id: number | null };   // null = a new one

/** Edits one template: its fields on one side, and on the other the form as the person who adds a part will see it. */
export function TemplateWindow({ template, onClose, onSaved }: { template: TemplateDraft; onClose: () => void; onSaved: () => void }) {
  const { itemTypes } = useSession();
  const [draft, setDraft] = useState(template);
  const set = (change: Partial<TemplateDraft>) => setDraft((d) => ({ ...d, ...change }));
  const list = useFieldList(draft.fields, (fields) => set({ fields }));
  const problem = problemIn(draft);

  const close = async () => {
    const isSame = JSON.stringify(draft) === JSON.stringify(template);
    if (isSame || await ask({ title: 'לסגור בלי לשמור?', note: 'השינויים בתבנית יימחקו.', yes: 'לסגור בלי לשמור', danger: true })) onClose();
  };
  return (
    <ActionModal title={template.id ? 'עריכת תבנית' : 'תבנית חדשה'} button="שמירה" disabled={problem !== null}
      onSave={() => api.saveItemTemplate(draft)} onSaved={onSaved} onClose={close}
      more={() => <><button onClick={close}>ביטול</button>{problem && <small className="muted">{problem}</small>}</>}>
      <div className="template-editor">
        <div>
          <Field label="שם התבנית *" hint="השם של כל חלק מתחיל במילה הזאת">
            <input autoFocus={!template.name} maxLength={60} placeholder="למשל: בורג" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="סוג חלק">
            <select value={draft.item_type_id ?? ''} onChange={(e) => set({ item_type_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">מי שמוסיף בוחר</option>
              <Options of={itemTypes.filter((t) => t.active || t.id === draft.item_type_id)} />
            </select>
          </Field>
          <h3>שדות</h3>
          {draft.fields.map((field, i) => (
            <FieldEditor key={list.keys[i]} field={field} isOpen={list.keys[i] === list.open} onToggle={() => list.toggle(i)}
              isFirst={i === 0} isLast={i === draft.fields.length - 1}
              onChange={(change) => list.change(i, change)} onMove={(by) => list.move(i, by)} onRemove={() => list.remove(i)} />
          ))}
          <button type="button" disabled={draft.fields.length >= 20} onClick={list.add}>+ הוספת שדה</button>
          <div className="template-active"><Check checked={draft.active} onChange={(active) => set({ active })}>מופיעה בדף ״חלק חדש״</Check></div>
        </div>
        <Preview key={list.keys.join()} template={draft} />
      </div>
    </ActionModal>
  );
}

/** The fields being edited. Each has a key that stays with it when the order changes; one is open at a time. */
function useFieldList(fields: TemplateField[], onChange: (fields: TemplateField[]) => void) {
  const nextKey = useRef(fields.length);
  const [keys, setKeys] = useState(() => fields.map((_, i) => i));
  const [open, setOpen] = useState<number | null>(null);
  return {
    keys, open,
    toggle: (at: number) => setOpen(open === keys[at] ? null : keys[at]),
    change: (at: number, change: Partial<TemplateField>) => onChange(fields.map((f, i) => (i === at ? { ...f, ...change } : f))),
    move: (at: number, by: -1 | 1) => { onChange(moved(fields, at, by)); setKeys(moved(keys, at, by)); },
    remove: (at: number) => { onChange(fields.filter((_, i) => i !== at)); setKeys(keys.filter((_, i) => i !== at)); },
    add: () => { const key = nextKey.current++; onChange([...fields, blankField()]); setKeys([...keys, key]); setOpen(key); },
  };
}

function Preview({ template }: { template: TemplateDraft }) {
  const [values, setValues] = useState<string[]>([]);
  return (
    <div className="template-preview" role="group" aria-label="תצוגה מקדימה">
      <h3>ככה זה ייראה</h3>
      {template.fields.length > 0 && <TemplateFields fields={template.fields} values={values} onChange={setValues} />}
      <div className="template-result">
        <small className="muted">השם שייכתב{template.fields.length > 0 && ' (אפשר למלא למעלה ולנסות)'}</small>
        <strong><bdi dir="rtl">{nameFrom(template, values) || '…'}</bdi></strong>
      </div>
    </div>
  );
}
