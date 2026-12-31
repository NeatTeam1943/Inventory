import { useNavigate, useParams } from 'react-router-dom';
import { ErrorBox } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useAction } from '../../lib/useAction';
import { ask } from '../../lib/ask';
import { HomesEditor } from './HomesEditor';
import { ItemFields } from './ItemFields';
import { useItemDraft } from './useItemDraft';

export function ItemEditPage() {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const nav = useNavigate();
  const { can } = useSession();
  const { draft, set, save } = useItemDraft(id);
  const { busy, error, run } = useAction();

  const saveAndGo = async () => {
    const savedId = await save();
    nav(id ? `/item/${id}` : `/item/${savedId}/edit`, { replace: true });
  };
  return (
    <div className="page narrow">
      <h1>{id ? 'עריכת חלק' : 'חלק חדש'}</h1>
      <ItemFields draft={draft} set={set} />
      <ErrorBox error={error} />
      <div className="actions">
        <button className="primary" disabled={busy || !draft.name || !draft.item_type_id} onClick={() => run(saveAndGo)}>שמירה</button>
        {id && <button onClick={() => nav(`/item/${id}`)}>לדף החלק</button>}
        {id && can('inventory.manage') && (
          <button className="danger" disabled={busy}
            onClick={async () => await ask({ title: 'למחוק את החלק?', note: 'אפשר רק כשאין לו מלאי.', yes: 'מחיקה', danger: true }) && run(() => api.deleteItem(id), () => nav('/'))}>מחיקה</button>
        )}
      </div>
      <HomesEditor itemId={id} />
    </div>
  );
}
