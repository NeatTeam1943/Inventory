import { useState, type ComponentType, type ReactNode } from 'react';

/** What the row of one kind of thing gets: the values as they are being edited, and how to change one. */
export interface RowProps<T> {
  draft: Partial<T>;
  set: <K extends keyof T>(field: K, value: T[K]) => void;
  isNew: boolean;
}

/** A table where every row is edited in place and saved by its own button. The last row adds a new one. */
export function EditableTable<T extends { id: string | number }>({ heads, rows, blank, Cells, isReady, busy, onSave }: {
  heads: string[]; rows: T[];
  blank: Partial<T>;                     // what a new row starts with
  Cells: ComponentType<RowProps<T>>;
  isReady: (draft: Partial<T>) => boolean;   // has what it takes to be saved
  busy: boolean; onSave: (value: Partial<T>) => void;
}) {
  const shared = { Cells, isReady, busy, onSave };
  return (
    <table className="parts plain stack">
      <thead><tr>{heads.map((h) => <th key={h}>{h}</th>)}<th></th></tr></thead>
      <tbody>
        {rows.map((r) => <Row key={r.id} value={r} isNew={false} {...shared} />)}
        <Row value={blank} isNew {...shared} />
      </tbody>
    </table>
  );
}

function Row<T>({ value, isNew, Cells, isReady, busy, onSave }: {
  value: Partial<T>; isNew: boolean; Cells: ComponentType<RowProps<T>>;
  isReady: (draft: Partial<T>) => boolean; busy: boolean; onSave: (value: Partial<T>) => void;
}) {
  const [draft, setDraft] = useState(value);
  const set: RowProps<T>['set'] = (field, next) => setDraft((d) => ({ ...d, [field]: next }));
  const save = () => { onSave(draft); if (isNew) setDraft(value); };
  return (
    <tr>
      <Cells draft={draft} set={set} isNew={isNew} />
      <td data-label=""><button disabled={busy || !isReady(draft)} onClick={save}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}

// ---- cells. `label` is the title of the cell on a phone, where a row is a card.

export function Cell({ label, children }: { label: string; children: ReactNode }) {
  return <td data-label={label}>{children}</td>;
}

export function NameCell({ value, placeholder, onChange }: { value?: string; placeholder: string; onChange: (name: string) => void }) {
  return <Cell label="שם"><input value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></Cell>;
}

export function TickCell({ label, value, onChange, type = 'checkbox' }: { label: string; value?: boolean; onChange: (on: boolean) => void; type?: 'checkbox' | 'radio' }) {
  return <Cell label={label}><input type={type} checked={value} onChange={(e) => onChange(e.target.checked)} /></Cell>;
}

export function SortCell({ value, onChange }: { value?: number; onChange: (sort: number) => void }) {
  return <Cell label="סדר"><input type="number" className="tiny" value={value} onChange={(e) => onChange(Number(e.target.value))} /></Cell>;
}
