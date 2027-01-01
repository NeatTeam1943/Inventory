import { useState } from 'react';
import { Empty, ErrorBox } from '../../../components/ui';
import { api } from '../../../lib/api';
import { ask } from '../../../lib/ask';
import { moved } from '../../../lib/itemTemplates';
import type { ItemTemplate } from '../../../lib/types';
import { useAction } from '../../../lib/useAction';
import { useLoad } from '../../../lib/useLoad';
import { TemplateCard } from './TemplateCard';
import { TemplateWindow, type TemplateDraft } from './TemplateWindow';

const BLANK: TemplateDraft = { id: null, name: '', item_type_id: null, fields: [], active: true };

/** The templates on the page of a new part (issue 141): the list, and a window that edits one. */
export function ItemTemplates() {
  const { data, error: loadError, reload } = useLoad(() => api.itemTemplates(), [], 'item-templates');
  const { busy, error, run } = useAction();
  const [editing, setEditing] = useState<TemplateDraft | null>(null);
  const templates = data ?? [];

  const move = (at: number, by: -1 | 1) => run(() => api.sortItemTemplates(moved(templates, at, by).map((t) => t.id)), reload);
  const remove = async (t: ItemTemplate) => {
    if (await ask({ title: `למחוק את התבנית ״${t.name}״?`, note: 'חלקים שכבר נוספו איתה לא משתנים.', yes: 'מחיקה', danger: true })) run(() => api.deleteItemTemplate(t.id), reload);
  };
  return (
    <section className="templates">
      <div className="box-head">
        <h2>תבניות לחלק חדש</h2>
        <button className="primary" onClick={() => setEditing(BLANK)}>+ תבנית חדשה</button>
      </div>
      <p className="muted">מי שמוסיף חלק בוחר תבנית, עונה על כמה שאלות קצרות, והשם של החלק נכתב לבד, תמיד באותה צורה.</p>
      <ErrorBox error={loadError ?? error} />
      {data && templates.length === 0 && <Empty>אין עדיין תבניות.</Empty>}
      {templates.map((t, i) => (
        <TemplateCard key={t.id} template={t} busy={busy} isFirst={i === 0} isLast={i === templates.length - 1}
          onMove={(by) => move(i, by)} onEdit={() => setEditing(t)}
          onCopy={() => setEditing({ ...t, id: null, name: `${t.name} (עותק)` })}
          onToggle={() => run(() => api.saveItemTemplate({ ...t, active: !t.active }), reload)} onDelete={() => remove(t)} />
      ))}
      {editing && <TemplateWindow template={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </section>
  );
}
