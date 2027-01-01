import { Fragment } from 'react';
import { Check, Field, LabelOptions } from '../../../components/ui';
import { FIELD_KINDS, KIND_LABELS, nameFrom } from '../../../lib/itemTemplates';
import type { TemplateField } from '../../../lib/types';
import { MoveButtons } from './MoveButtons';
import { OptionsEditor } from './OptionsEditor';

/** One field of a template: a line that tells what it is, and when it is open, everything about it. */
export function FieldEditor({ field, isOpen, onToggle, isFirst, isLast, onChange, onMove, onRemove }: {
  field: TemplateField; isOpen: boolean; onToggle: () => void; isFirst: boolean; isLast: boolean;
  onChange: (change: Partial<TemplateField>) => void; onMove: (by: -1 | 1) => void; onRemove: () => void;
}) {
  const name = field.label || 'שדה חדש';
  return (
    <div className={isOpen ? 'field-editor open' : 'field-editor'}>
      <div className="field-editor-head">
        <button type="button" className="field-editor-name" aria-expanded={isOpen} onClick={onToggle}>
          <strong>{name}{field.required && ' *'}</strong>
          <small className="muted">{summaryOf(field)}</small>
        </button>
        <MoveButtons of={name} isFirst={isFirst} isLast={isLast} onMove={onMove} />
        <button type="button" className="icon" title="הסרת השדה" aria-label={`${name}: הסרה`} onClick={onRemove}>✕</button>
      </div>
      {isOpen && (
        <div className="field-editor-body">
          <div className="grid2">
            <Field label="שם השדה *">
              <input autoFocus={!field.label} maxLength={60} placeholder="למשל: אורך" value={field.label} onChange={(e) => onChange({ label: e.target.value })} />
            </Field>
            <Field label="איך עונים">
              <select value={field.kind} onChange={(e) => onChange({ kind: e.target.value as TemplateField['kind'] })}>
                <LabelOptions values={FIELD_KINDS} labels={KIND_LABELS} />
              </select>
            </Field>
          </div>
          {field.kind === 'choice' && <OptionsEditor options={field.options} onChange={(options) => onChange({ options })} />}
          <Field label="מילה אחרי התשובה (לא חובה)">
            <input maxLength={30} placeholder="למשל: אינץ'" value={field.unit} onChange={(e) => onChange({ unit: e.target.value })} />
          </Field>
          <div className="field-editor-ticks">
            <Check checked={field.required} onChange={(required) => onChange({ required })}>חובה</Check>
            <Check checked={field.in_name} onChange={(in_name) => onChange({ in_name })}>לכתוב גם ״{field.label || 'שם השדה'}״ בשם החלק</Check>
          </div>
          <small className="muted">בשם החלק: <bdi dir="rtl">{nameFrom({ name: '', fields: [field] }, [field.options[0] ?? '5'])}</bdi></small>
        </div>
      )}
    </div>
  );
}

// each answer on its own, so that 8-32 and M3 keep their order in a Hebrew line
const summaryOf = ({ kind, options }: TemplateField) =>
  (kind === 'choice' && options.length ? options.map((o, i) => <Fragment key={o}>{i > 0 && ', '}<bdi>{o}</bdi></Fragment>) : KIND_LABELS[kind]);
