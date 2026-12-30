import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import type { Stock } from '../../lib/types';

/** Which units this is about: the part, where it is, its state and how many. */
export const StockTitle = ({ stock }: { stock: Stock }) => (
  <p className="muted">{stock.item_name} · {placeName(stock.location_id, stock.location_name)} · {stock.state_name} ({fmtQty(stock.quantity)})</p>
);
