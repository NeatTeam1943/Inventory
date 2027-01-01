import type { NewItem } from '../../lib/api/items';

// The columns of the Excel file: one for each field of a new part, and the amount.
// The file that is downloaded and the one that is read both follow this list.

type Values = Omit<NewItem, 'home'>;
export type ColumnKey = keyof Values;
type Kind = 'text' | 'number' | 'type' | 'teams';

export interface Column { key: ColumnKey; title: string; kind: Kind; width: number; max?: number; example: string | number }

/** A row whose name starts with this is the one that came with the file, and is not read. */
export const EXAMPLE = 'דוגמה:';

export const COLUMNS: Column[] = [
  { key: 'name', title: 'שם', kind: 'text', width: 34, max: 80, example: `${EXAMPLE} בורג M3, אורך 10 מ״מ, אלן` },
  { key: 'item_type_id', title: 'סוג חלק', kind: 'type', width: 16, example: '' },   // the example is the first type there is
  { key: 'teams', title: 'תחום אחריות', kind: 'teams', width: 18, example: '' },
  { key: 'quantity', title: 'כמות', kind: 'number', width: 10, example: 50 },
  { key: 'description', title: 'תיאור', kind: 'text', width: 28, max: 1000, example: '' },
  { key: 'sku', title: 'מק״ט', kind: 'text', width: 16, max: 60, example: '' },
  { key: 'unit_weight_g', title: 'משקל יחידה (גרם)', kind: 'number', width: 18, example: '' },
  { key: 'unit_price', title: 'מחיר יחידה (₪)', kind: 'number', width: 16, example: 0.5 },
  { key: 'purchase_url', title: 'קישור לקנייה', kind: 'text', width: 24, example: '' },
  { key: 'cad_url', title: 'קישור ל-CAD', kind: 'text', width: 24, example: '' },
  { key: 'count_interval_days', title: 'ספירה כל (ימים)', kind: 'number', width: 16, example: '' },
  { key: 'notes', title: 'הערות', kind: 'text', width: 28, max: 1000, example: '' },
];
export const SHEET = 'חלקים';
export const ANSWERS_SHEET = 'אפשרויות';
