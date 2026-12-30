import type { StockDialog } from '../../components/stock';
import { Modal } from '../../components/ui';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import type { Item, Stock } from '../../lib/types';
import type { Update } from './updates';

export function UpdateMenu({ item, stock, updates, onPick, onClose }: {
  item: Item; stock: Stock; updates: Update[]; onPick: (dialog: StockDialog) => void; onClose: () => void;
}) {
  return (
    <Modal title="מה לעדכן?" onClose={onClose}>
      <p className="muted">{item.name} · {placeName(stock.location_id, stock.location_name)} · {stock.state_name} ({fmtQty(stock.quantity)})</p>
      <ul className="guide-list">
        {updates.map((u) => (
          <li key={u.dialog.kind}>
            <button type="button" className="guide-row" onClick={() => onPick(u.dialog)}>
              <span className="guide-text"><strong>{u.name}</strong><span className="muted">{u.about}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
