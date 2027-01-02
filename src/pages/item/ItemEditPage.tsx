import { Link, useNavigate, useParams } from 'react-router-dom';
import { BackLink, ErrorBox } from '../../components/ui';
import { api } from '../../lib/api';
import { PlacePicker } from '../../components/PlacePicker';
import { useSession } from '../../lib/session';
import { useAction } from '../../lib/useAction';
import { ask } from '../../lib/ask';
import { HomesEditor } from './HomesEditor';
import { ItemFields } from './ItemFields';
import { JustSaved } from './JustSaved';
import { TemplatePicker } from './TemplatePicker';
import { useItemDraft, type Previous } from './useItemDraft';
import { useItemTemplate } from './useItemTemplate';

export function ItemEditPage() {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const nav = useNavigate();
  const { can } = useSession();
  const { draft, set, save, home, setHome, previous, visit } = useItemDraft(id);
  const { busy, error, run } = useAction();
  const template = useItemTemplate(visit, draft.name ?? '', set);

  const checkAndRun = async (action: () => Promise<void>) => {
    const { missing } = template;
    if (missing.length === 0 || await ask({ title: `לא מילאת: ${missing.join(', ')}`, note: 'לשמור את החלק בכל זאת?', yes: 'שמירה בכל זאת' })) run(action);
  };

  const saveAndGo = async () => {
    const savedId = await save();
    // without a home, stay in the form, where homes are added
    nav(id || home !== '' ? `/item/${savedId}` : `/item/${savedId}/edit`, { replace: true });
  };
  // the next part usually goes to the same cabinet, so its home stays too
  const saveAndNext = async () => {
    const saved: Previous = { id: await save(), name: draft.name!, item_type_id: draft.item_type_id, teams: draft.teams };
    window.scrollTo(0, 0);
    nav(home === '' ? '/item/new' : `/item/new?home=${home}`, { replace: true, state: { previous: saved } });
  };
  return (
    <div className="page narrow">
      {id && <BackLink to={`/item/${id}`}>חזרה לדף החלק</BackLink>}
      <h1>{id ? 'עריכת חלק' : 'חלק חדש'}</h1>
      {previous && <JustSaved part={previous} />}
      {!id && <p><Link className="button" to="/item/import">הוספת הרבה חלקים מאקסל</Link></p>}
      {!id && <TemplatePicker {...template} />}
      <ItemFields key={id ?? visit} draft={draft} set={set} focusName={previous !== null} />
      {!id && <PlacePicker label="איפה הוא גר (הבית, לא חובה)" value={home} onChange={setHome} kinds={['storage']} />}
      <ErrorBox error={error} />
      <div className="actions">
        <button className="primary" disabled={busy || !draft.name || !draft.item_type_id} onClick={() => checkAndRun(saveAndGo)}>שמירה</button>
        {id && can('inventory.manage') && (
          <button className="danger" disabled={busy}
            onClick={async () => await ask({ title: 'למחוק את החלק?', note: 'אפשר רק כשאין לו מלאי.', yes: 'מחיקה', danger: true }) && run(() => api.deleteItem(id), () => nav('/'))}>מחיקה</button>
        )}
        {!id && <button disabled={busy || !draft.name || !draft.item_type_id} onClick={() => checkAndRun(saveAndNext)}>שמירה וחלק חדש</button>}
      </div>
      <HomesEditor itemId={id} />
    </div>
  );
}
