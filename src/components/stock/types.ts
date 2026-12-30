import type { ItemHome, Stock } from '../../lib/types';

/** Which window is open, and about what. */
export type StockDialog =
  | { kind: 'move'; stock: Stock }
  | { kind: 'return'; stock: Stock }
  | { kind: 'remove'; stock: Stock }
  | { kind: 'state'; stock: Stock }
  | { kind: 'count'; stock: Stock }
  | { kind: 'notes'; stock: Stock }
  | { kind: 'home'; stock: Stock; homes: ItemHome[] }
  | { kind: 'add'; itemId: number | null; homes: ItemHome[]; locationId?: number; homeId?: number | null; stateId?: number; unitWeight?: number | null }
  | { kind: 'bring'; locationId: number; locationName: string }
  | { kind: 'countAll'; itemId: number; itemName: string; unitWeight: number | null; rows: Stock[] }
  | { kind: 'moveAll'; locationId: number; locationName: string };

export type StockDialogKind = StockDialog['kind'];

/** What the window of one kind gets. */
export type DialogProps<K extends StockDialogKind> = Extract<StockDialog, { kind: K }> & {
  onClose: () => void;
  /** the change was saved: refresh the page and close */
  onSaved: () => void;
};
