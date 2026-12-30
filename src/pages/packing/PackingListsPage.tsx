import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Empty, ErrorBox } from '../../components/ui';
import { api } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { packingStatusLabel } from '../../lib/labels';
import { useSession } from '../../lib/session';
import type { PackingList } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { NewListDialog } from './NewListDialog';

export function PackingListsPage() {
  const { can } = useSession();
  const nav = useNavigate();
  const { data, error } = useLoad(() => api.packingLists(), [], 'packing-lists');
  const [creating, setCreating] = useState<null | { from?: PackingList; template: boolean }>(null);
  const lists = data ?? [];
  const templates = lists.filter((l) => l.is_template);
  const events = lists.filter((l) => !l.is_template && l.kind !== 'return' && l.status !== 'unpacked');
  const finished = lists.filter((l) => !l.is_template && l.kind !== 'return' && l.status === 'unpacked')
    .sort((a, b) => (b.status_changed_at ?? '').localeCompare(a.status_changed_at ?? ''));
  const returns = lists.filter((l) => l.kind === 'return' && l.status !== 'unpacked');
  return (
    <div className="page">
      <div className="page-head">
        <h1>צ׳קליסטים</h1>
        {can('inventory.pack') && (
          <div className="actions">
            <button className="primary" data-tour="new-list" onClick={() => setCreating({ template: false })}>+ צ׳קליסט</button>
            <button onClick={() => setCreating({ template: true })}>+ תבנית</button>
          </div>
        )}
      </div>
      <ErrorBox error={error} />
      {data && events.length === 0 && <Empty>{finished.length ? 'אין צ׳קליסט פתוח.' : 'עוד אין.'}</Empty>}
      <div className="cards">
        {events.map((l) => (
          <ListCard key={l.id} list={l}>
            <Dates list={l} />
            <div><Badge>{packingStatusLabel[l.status]}</Badge> <span className="muted">{l.checked_count}/{l.item_count}</span></div>
          </ListCard>
        ))}
      </div>
      {returns.length > 0 && (
        <>
          <h2>החזרות פתוחות</h2>
          <div className="cards">
            {returns.map((l) => (
              <ListCard key={l.id} list={l}><div className="muted">{l.checked_count}/{l.item_count} הוחזרו</div></ListCard>
            ))}
          </div>
        </>
      )}
      <h2>תבניות</h2>
      <p className="muted">מה שתמיד לוקחים, מוגדר מראש (גם לפני העונה). כל צ׳קליסט יכול להתחיל מעותק.</p>
      <div className="cards">
        {templates.map((l) => (
          <div key={l.id} className="loc-card">
            <div>
              <Link to={`/packing/${l.id}`}><strong>{l.name}</strong></Link>
              <div className="muted">{l.item_count} פריטים</div>
              {can('inventory.pack') && <button onClick={() => setCreating({ from: l, template: false })}>צ׳קליסט חדש מהתבנית</button>}
            </div>
          </div>
        ))}
      </div>
      {finished.length > 0 && (
        <details className="archive">
          <summary>ארכיון ({finished.length})</summary>
          <p className="muted">צ׳קליסטים שהסתיימו ונפרקו בסדנה. הם עוברים לכאן לבד.</p>
          <div className="cards">
            {finished.map((l) => (
              <ListCard key={l.id} list={l}>
                <Dates list={l} />
                <div className="muted">{l.item_count} פריטים · הסתיים {fmtDate(l.status_changed_at)}</div>
              </ListCard>
            ))}
          </div>
        </details>
      )}
      {creating && <NewListDialog {...creating} onClose={() => setCreating(null)} onCreated={(id) => nav(`/packing/${id}`)} />}
    </div>
  );
}

const Dates = ({ list }: { list: PackingList }) => (
  <div className="muted">{fmtDate(list.event_date)}{list.return_date && <> – {fmtDate(list.return_date)}</>}</div>
);

function ListCard({ list, children }: { list: PackingList; children: ReactNode }) {
  return (
    <Link to={`/packing/${list.id}`} className="loc-card">
      <div><strong>{list.name}</strong>{children}</div>
    </Link>
  );
}
