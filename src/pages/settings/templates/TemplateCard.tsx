import { Badge, MoreActions } from '../../../components/ui';
import { askedLabel, exampleOf } from '../../../lib/itemTemplates';
import { useSession } from '../../../lib/session';
import type { ItemTemplate } from '../../../lib/types';
import { MoveButtons } from './MoveButtons';

export function TemplateCard({ template, busy, isFirst, isLast, onMove, onEdit, onCopy, onToggle, onDelete }: {
  template: ItemTemplate; busy: boolean; isFirst: boolean; isLast: boolean;
  onMove: (by: -1 | 1) => void; onEdit: () => void; onCopy: () => void; onToggle: () => void; onDelete: () => void;
}) {
  const { itemTypes } = useSession();
  const type = itemTypes.find((t) => t.id === template.item_type_id);
  return (
    <div className={template.active ? 'card template-card' : 'card template-card hidden-one'}>
      <div className="template-head">
        <strong>{template.name}</strong>
        {type && <Badge>{type.name}</Badge>}
        {!template.active && <Badge>מוסתרת</Badge>}
        <MoveButtons of={template.name} disabled={busy} isFirst={isFirst} isLast={isLast} onMove={onMove} />
      </div>
      <div className="muted">{template.fields.length ? template.fields.map(askedLabel).join(' · ') : 'בלי שדות: כותבת רק את השם'}</div>
      <div className="template-example">לדוגמה: <bdi dir="rtl">{exampleOf(template)}</bdi></div>
      <div className="actions">
        <button disabled={busy} onClick={onEdit}>עריכה</button>
        <MoreActions>
          <button disabled={busy} onClick={onCopy}>שכפול</button>
          <button disabled={busy} onClick={onToggle}>{template.active ? 'הסתרה' : 'הצגה'}</button>
          <button className="danger" disabled={busy} onClick={onDelete}>מחיקה</button>
        </MoreActions>
      </div>
    </div>
  );
}
