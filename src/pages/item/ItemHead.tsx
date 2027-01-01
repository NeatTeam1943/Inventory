import { Link } from 'react-router-dom';
import type { StockDialog } from '../../components/stock';
import { Badge } from '../../components/ui';
import { countdown, fmtQty, isDue } from '../../lib/format';
import { useSession } from '../../lib/session';
import { fmtWeight } from '../../lib/weight';
import { nameOfTeam } from '../../lib/teams';
import type { Item, ItemHome, ItemType, Stock } from '../../lib/types';

export function ItemHead({ item, type, stock, homes, mayAdd, onDialog }: {
  item: Item; type?: ItemType; stock?: Stock[]; homes: ItemHome[]; mayAdd: boolean; onDialog: (d: StockDialog) => void;
}) {
  const { teams, can } = useSession();
  const { id, unit_weight_g: unitWeight, next_count_due: countDue } = item;
  const total = (stock ?? []).reduce((sum, s) => sum + Number(s.quantity), 0);
  const mayCount = can('inventory.adjust') && stock && (countDue || stock.length > 1);
  return (
    <div className="page-head">
      <div>
        <h1>{item.name} {!item.active && <span className="muted">(לא פעיל)</span>}</h1>
        <div className="chips">
          {type && <Badge>{type.name}{type.quantity_mode === 'move_only' ? ' · רק הזזה' : ''}</Badge>}
          {item.teams.length ? item.teams.map((t) => <Badge key={t}>{nameOfTeam(teams, t, t)}</Badge>) : <Badge>כללי</Badge>}
          <Badge>סה״כ {fmtQty(total)}{unitWeight && total > 0 ? ` · ${fmtWeight(total * unitWeight)}` : ''}</Badge>
          {item.active && countDue && <Badge color={isDue(countDue) ? '#c62828' : undefined}>{countdown(countDue)}</Badge>}
        </div>
      </div>
      <div className="actions">
        {mayAdd && <button className="primary" data-tour="add" onClick={() => onDialog({ kind: 'add', itemId: id, homes, unitWeight })}>+ הוספה</button>}
        {mayCount && <button onClick={() => onDialog({ kind: 'countAll', itemId: id, itemName: item.name, unitWeight, rows: stock })}>ספירת החלק</button>}
        {item.can_edit && <Link className="button" to={`/item/${id}/edit`}>עריכה</Link>}
      </div>
    </div>
  );
}
