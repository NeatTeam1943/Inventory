import { ErrorBox, Options } from '../../components/ui';
import { api } from '../../lib/api';
import { nameFrom, fieldsOf } from '../../lib/itemTemplates';
import { useSession } from '../../lib/session';
import type { ItemTemplate } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { Cell, EditableTable, NameCell, SortCell, TickCell, type RowProps } from './EditableTable';

/** The templates on the page of a new part (issue 141). */
export function ItemTemplates() {
  const { data, error: loadError, reload } = useLoad(() => api.itemTemplates(), []);   // no cache: its rows are copied into inputs
  const { busy, error, run } = useAction();
  const templates = data ?? [];
  return (
    <>
      <h2>תבניות לחלק חדש</h2>
      <p className="muted">
        השדות מופרדים בפסיק. אחרי נקודתיים כותבים תשובות מוכנות, עם | ביניהן. הסימן # הוא המקום של הערך בשם.
        למשל <bdi>הברגה: 10-32 | M3, אורך # אינץ'</bdi> נותן ״בורג M3, אורך 1 אינץ'״.
      </p>
      <ErrorBox error={loadError ?? error} />
      {data && (
        <EditableTable<ItemTemplate> heads={['שם', 'שדות', 'סוג חלק', 'פעיל', 'סדר']} rows={templates} Cells={TemplateCells}
          blank={{ name: '', fields: '', item_type_id: null, active: true, sort: templates.length + 1 }}
          isReady={(t) => Boolean(t.name?.trim())} busy={busy} onSave={(t) => run(() => api.saveItemTemplate(t), reload)} />
      )}
    </>
  );
}

function TemplateCells({ draft, set, isNew }: RowProps<ItemTemplate>) {
  const { itemTypes } = useSession();
  const template = { name: draft.name ?? '', fields: draft.fields ?? '' };
  const example = nameFrom(template, fieldsOf(template).map((f) => f.options[0] ?? '…'));
  return (
    <>
      <NameCell value={draft.name} placeholder={isNew ? 'תבנית חדשה…' : ''} onChange={(v) => set('name', v)} />
      <Cell label="שדות">
        <textarea rows={3} maxLength={600} value={draft.fields ?? ''} onChange={(e) => set('fields', e.target.value)} />
        {template.fields && <small className="muted">לדוגמה: <bdi dir="rtl">{example}</bdi></small>}
      </Cell>
      <Cell label="סוג חלק">
        <select value={draft.item_type_id ?? ''} onChange={(e) => set('item_type_id', e.target.value ? Number(e.target.value) : null)}>
          <option value="">לא קובעת</option>
          <Options of={itemTypes} />
        </select>
      </Cell>
      <TickCell label="פעיל" value={draft.active} onChange={(v) => set('active', v)} />
      <SortCell value={draft.sort} onChange={(v) => set('sort', v)} />
    </>
  );
}
