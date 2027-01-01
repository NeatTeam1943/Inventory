import type { InputHTMLAttributes } from 'react';
import { Check, Field } from '../../components/ui';
import { useSession } from '../../lib/session';
import type { Item } from '../../lib/types';
import type { SetField } from './useItemDraft';

type FieldsOfType<T> = { [K in keyof Item]: Item[K] extends T ? K : never }[keyof Item];
type TextField = FieldsOfType<string | null>;
type NumberField = FieldsOfType<number | null>;

export function ItemFields({ draft, set, focusName = false }: { draft: Partial<Item>; set: SetField; focusName?: boolean }) {
  const { itemTypes } = useSession();
  const text = (field: TextField) => ({ value: draft[field] ?? '', onChange: (e: { target: { value: string } }) => set(field, e.target.value) });
  const number = (field: NumberField): InputHTMLAttributes<HTMLInputElement> => ({
    type: 'number', value: draft[field] ?? '', onChange: (e) => set(field, e.target.value === '' ? null : Number(e.target.value)),
  });
  return (
    <>
      <Field label="שם *"><input autoFocus={focusName} {...text('name')} /></Field>
      <Field label="תיאור"><textarea rows={2} {...text('description')} /></Field>
      <Field label="סוג חלק *">
        <select value={draft.item_type_id ?? ''} onChange={(e) => set('item_type_id', Number(e.target.value))}>
          {itemTypes.filter((t) => t.active || t.id === draft.item_type_id).map((t) => (
            <option key={t.id} value={t.id}>{t.name}{t.quantity_mode === 'move_only' ? ' (רק הזזה)' : ''}</option>
          ))}
        </select>
      </Field>
      <TeamChips value={draft.teams ?? []} onChange={(teams) => set('teams', teams)} />
      <div className="grid2">
        <Field label="משקל יחידה (גרם)" hint="כמה שוקלת יחידה אחת שלמה, למשל גליל. לא כמה יש: את זה מוסיפים בדף החלק, ב״הוספה״."><input step="any" {...number('unit_weight_g')} /></Field>
        <Field label="מק״ט"><input {...text('sku')} /></Field>
        <Field label="מחיר יחידה (₪)"><input step="0.01" {...number('unit_price')} /></Field>
        <Field label="קישור לקנייה"><input type="url" dir="ltr" {...text('purchase_url')} /></Field>
        <Field label="קישור ל-CAD"><input type="url" dir="ltr" {...text('cad_url')} /></Field>
        <Field label="ספירה כל (ימים)" hint="ריק = בלי תזכורת"><input min="1" max="730" step="1" {...number('count_interval_days')} /></Field>
      </div>
      <Field label="הערות"><textarea rows={2} {...text('notes')} /></Field>
      <Check checked={draft.active ?? true} onChange={(active) => set('active', active)}>פעיל</Check>
    </>
  );
}

function TeamChips({ value, onChange }: { value: string[]; onChange: (teams: string[]) => void }) {
  const { teams } = useSession();
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((t) => t !== id) : [...value, id]);
  return (
    // not a <Field>: that is a <label>, and pressing the words of a label presses its first button (issue 132)
    <div className="field" role="group" aria-label="תחום אחריות">
      <span>תחום אחריות</span>
      <div className="chips">
        {teams.map((t) => <button type="button" key={t.id} aria-pressed={value.includes(t.id)} className={value.includes(t.id) ? 'chip on' : 'chip'} onClick={() => toggle(t.id)}>{t.name}</button>)}
      </div>
      <small>בלי סימון = כללי</small>
    </div>
  );
}
