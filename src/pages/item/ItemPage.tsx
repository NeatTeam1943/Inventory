import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ItemPhoto } from '../../components/photo/ItemPhoto';
import { StockDialogView, type StockDialog } from '../../components/stock';
import { BackLink, Empty, ErrorBox, Loading } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Stock } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { ItemFacts } from './ItemFacts';
import { ItemHead } from './ItemHead';
import { ItemLog } from './ItemLog';
import { IMAGE_ID, ItemPlace } from './ItemPlace';
import { StockRow } from './StockRow';
import { UpdateMenu } from './UpdateMenu';
import { updatesOf } from './updates';
import { useShownPlace } from './useShownPlace';

export function ItemPage() {
  const id = Number(useParams().id);
  const { itemTypes, can } = useSession();
  const item = useLoad(() => api.item(id), [id], `item:${id}`);
  const stock = useLoad(() => api.stock({ item: id }), [id], `item-stock:${id}`);
  const homes = useLoad(() => api.homes({ item: id }), [id], `item-homes:${id}`);
  const log = useLoad(() => api.movements(id), [id], `item-log:${id}`);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [updating, setUpdating] = useState<Stock | null>(null);
  const shown = useShownPlace(homes.data, stock.data);
  const action = useAction();
  const reload = () => { item.reload(); stock.reload(); log.reload(); };

  const it = item.data;
  if (item.error) return <ErrorBox error={item.error} />;
  if (!it) return <Loading />;

  const type = itemTypes.find((t) => t.id === it.item_type_id);
  const mayAdd = can('inventory.adjust') && (type?.quantity_mode !== 'move_only' || it.can_edit);
  const itsHomes = homes.data ?? [];
  const rows = stock.data ?? [];
  const updates = (s: Stock) => updatesOf(s, { item: it, homes: itsHomes, mayAdd, can });
  const showOnPhoto = (s: Stock) => {
    shown.show(s.location_id);
    document.getElementById(IMAGE_ID)?.scrollIntoView({ behavior: 'smooth' });
  };
  // one unit goes straight back; more than one asks how many
  const giveBack = (s: Stock) => (Number(s.quantity) > 1 ? setDialog({ kind: 'return', stock: s }) : action.run(() => api.returnHome(s.id), reload));
  const closeDialog = () => {
    setDialog(null);
    if (dialog?.kind === 'countAll') reload();   // a count refused because the stock changed: show the new quantities
  };

  return (
    <div className="page">
      <BackLink to="/">חזרה לכל החלקים</BackLink>
      <ItemHead item={it} type={type} stock={stock.data} homes={itsHomes} mayAdd={mayAdd} onDialog={setDialog} />
      <ItemPhoto key={id} itemId={id} name={it.name} canEdit={it.can_edit} />
      {it.description && <p>{it.description}</p>}
      <ItemFacts item={it} />

      <h2>איפה זה</h2>
      <ErrorBox error={stock.error ?? action.error} />
      {stock.data && rows.length === 0 && <Empty>אין מלאי של החלק הזה.</Empty>}
      <div className="stock-list">
        {rows.map((s) => (
          <StockRow key={s.id} stock={s} busy={action.busy} mayUpdate={updates(s).length > 0} onShow={() => showOnPhoto(s)}
            onReturn={() => giveBack(s)} onMove={() => setDialog({ kind: 'move', stock: s })} onUpdate={() => setUpdating(s)} />
        ))}
      </div>

      <ItemPlace item={it} homes={itsHomes} shown={shown} />
      <ItemLog log={log} />

      {updating && (
        <UpdateMenu item={it} stock={updating} updates={updates(updating)} onClose={() => setUpdating(null)}
          onPick={(next) => { setUpdating(null); setDialog(next); }} />
      )}
      {dialog && <StockDialogView dialog={dialog} onDone={reload} onClose={closeDialog} />}
    </div>
  );
}
