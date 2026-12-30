import type { StockDialog } from '../../components/stock';
import type { Item, ItemHome, Stock } from '../../lib/types';

export interface Update { name: string; about: string; dialog: StockDialog }

/** What else can be done with the units of one row, in the words of what happened (issue 114). */
export function updatesOf(stock: Stock, { item, homes, mayAdd, can }: {
  item: Item; homes: ItemHome[];
  mayAdd: boolean;   // some types can only be moved, unless the person edits the part
  can: (perm: string) => boolean;
}): Update[] {
  const mayAdjust = can('inventory.adjust');
  const all: (Update | false)[] = [
    mayAdjust && { name: 'משהו נשבר או תוקן', about: 'משנים את המצב של היחידות, למשל לתקול', dialog: { kind: 'state', stock } },
    mayAdjust && { name: 'המספר לא נכון', about: 'סופרים וכותבים כמה באמת יש כאן', dialog: { kind: 'count', stock } },
    mayAdd && {
      name: 'הגיעו עוד יחידות', about: 'מוסיפים לכמות שיש כאן',
      dialog: { kind: 'add', itemId: item.id, homes, unitWeight: item.unit_weight_g, locationId: stock.location_id, homeId: stock.home_location_id, stateId: stock.state_id },
    },
    mayAdd && { name: 'נגמר, אבד או נזרק', about: 'מורידים יחידות מהמלאי', dialog: { kind: 'remove', stock } },
    mayAdjust && { name: stock.notes ? 'עריכת ההערה' : 'הוספת הערה', about: 'משהו שכדאי לדעת על היחידות האלה', dialog: { kind: 'notes', stock } },
    can('inventory.move') && homes.length > 0 && { name: 'שינוי המקום הקבוע', about: 'לאן היחידות האלה חוזרות. לא מזיז אותן עכשיו', dialog: { kind: 'home', stock, homes } },
  ];
  return all.filter((u): u is Update => !!u);
}
