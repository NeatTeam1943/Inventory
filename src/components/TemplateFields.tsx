import { useState } from 'react';
import { askedLabel } from '../lib/itemTemplates';
import type { TemplateField } from '../lib/types';
import { Field } from './ui';

/** The questions of a template. `values` are the answers, in the order of the fields. */
export function TemplateFields({ fields, values, onChange }: { fields: TemplateField[]; values: string[]; onChange: (values: string[]) => void }) {
  const fill = (at: number, value: string) => onChange(fields.map((_, i) => (i === at ? value : values[i] ?? '')));
  return (
    <div className="template-fields">
      {fields.map((field, i) => {
        const answer = { field, value: values[i] ?? '', onChange: (value: string) => fill(i, value) };
        return field.kind === 'choice' ? <Choice key={i} {...answer} /> : <Typed key={i} {...answer} />;
      })}
    </div>
  );
}

interface AnswerProps { field: TemplateField; value: string; onChange: (value: string) => void }

function Typed({ field, value, onChange }: AnswerProps) {
  return (
    <Field label={askedLabel(field)}>
      <input inputMode={field.kind === 'number' ? 'decimal' : undefined} value={value}
        onChange={(e) => onChange(field.kind === 'number' ? e.target.value.replace(/[^\d.,/ -]/g, '') : e.target.value)} />
    </Field>
  );
}

/** One press on an answer. What is not in the list is typed under "אחר". */
function Choice({ field, value, onChange }: AnswerProps) {
  const [other, setOther] = useState(false);
  const isOther = value !== '' ? !field.options.includes(value) : other;
  const pick = (option: string) => { setOther(false); onChange(option === value ? '' : option); };
  const toggleOther = () => { setOther(!isOther); onChange(''); };
  const chip = (on: boolean) => ({ type: 'button' as const, 'aria-pressed': on, className: on ? 'chip on' : 'chip' });
  return (
    <div className="field" role="group" aria-label={askedLabel(field)}>
      <span>{askedLabel(field)}</span>
      <div className="chips">
        {field.options.map((o) => <button key={o} {...chip(!isOther && o === value)} onClick={() => pick(o)}><bdi>{o}</bdi></button>)}
        <button {...chip(isOther)} onClick={toggleOther}>אחר…</button>
      </div>
      {isOther && <input autoFocus aria-label={`${field.label}, תשובה אחרת`} placeholder="תשובה אחרת" value={value}
        onChange={(e) => { setOther(true); onChange(e.target.value); }} />}
    </div>
  );
}
