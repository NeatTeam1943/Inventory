import type { NewItem } from '../../lib/api/items';
import type { ItemType, Team } from '../../lib/types';
import { COLUMNS, EXAMPLE, type Column, type ColumnKey } from './columns';
import type { CellValue } from './excelFile';

/** A row of the file. With a problem, or when the part exists, it is shown and not saved. */
export interface ImportRow { line: number; part: NewItem; problems: string[]; exists: boolean }

export interface Known { itemTypes: ItemType[]; teams: Team[]; names: string[]; /** who adds only for their own team */ onlyTeam: string | null }

/** Names as people compare them, like inventory.same_name in the database. */
export const sameName = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase();
/** Titles and answers also without the different quote marks: מק"ט, מק״ט. */
const plain = (text: string) => sameName(text).replace(/["'״׳*]/g, '');
const textOf = (cell: CellValue | undefined) => (cell instanceof Date ? cell.toLocaleDateString('he-IL') : String(cell ?? '')).trim();

export function readRows(cells: CellValue[][], known: Known): ImportRow[] {
  const titles = (cells[0] ?? []).map((c) => plain(textOf(c)));
  const at = new Map(COLUMNS.map((c) => [c.key, titles.indexOf(plain(c.title))]));
  if (at.get('name') === -1) throw new Error('לא נמצאה עמודה בשם ״שם״ בשורה הראשונה. כדאי להתחיל מהקובץ לדוגמה.');
  const seen = new Set(known.names.map(sameName));
  const rows: ImportRow[] = [];
  cells.slice(1).forEach((row, i) => {
    if (row.every((c) => textOf(c) === '')) return;
    if (textOf(row[at.get('name')!]).startsWith(EXAMPLE)) return;
    const read = readRow((key) => row[at.get(key) ?? -1], known);
    const name = sameName(read.part.name);
    rows.push({ line: i + 2, ...read, exists: name !== '' && seen.has(name) });   // also the second time in the file itself
    if (read.problems.length === 0) seen.add(name);
  });
  return rows;
}

function readRow(cellOf: (key: ColumnKey) => CellValue | undefined, { itemTypes, teams, onlyTeam }: Known): Pick<ImportRow, 'part' | 'problems'> {
  const problems: string[] = [];
  const text = (c: Column) => {
    const value = textOf(cellOf(c.key));
    if (c.max && value.length > c.max) problems.push(`${c.title}: עד ${c.max} תווים`);
    return value || null;
  };
  const number = (c: Column) => {
    const cell = cellOf(c.key), value = textOf(cell);
    if (value === '') return null;
    const n = typeof cell === 'number' ? cell : Number(value.replace(/[,₪\s]/g, ''));
    if (cell instanceof Date || !Number.isFinite(n) || n < 0) { problems.push(`${c.title}: ״${value}״ הוא לא מספר מתאים`); return null; }
    return n;
  };
  const column = (key: ColumnKey) => COLUMNS.find((c) => c.key === key)!;
  const url = (key: 'purchase_url' | 'cad_url') => {
    const value = text(column(key));
    if (value && !/^https?:\/\//.test(value)) problems.push(`${column(key).title}: צריך להתחיל ב-https://`);
    return value;
  };

  const name = text(column('name')) ?? '';
  if (!name) problems.push('חסר שם');

  const typeName = textOf(cellOf('item_type_id'));
  const type = itemTypes.find((t) => t.active && plain(t.name) === plain(typeName));
  if (!type) problems.push(typeName ? `אין סוג חלק בשם ״${typeName}״` : 'חסר סוג חלק');

  const teamIds: string[] = [];
  for (const wanted of textOf(cellOf('teams')).split(/[,;/]/).map((t) => t.trim()).filter((t) => t && plain(t) !== 'כללי')) {
    const team = teams.find((t) => t.active && plain(t.name) === plain(wanted));
    if (team) teamIds.push(team.id); else problems.push(`אין צוות בשם ״${wanted}״`);
  }
  if (onlyTeam && teamIds.length === 0) teamIds.push(onlyTeam);
  if (onlyTeam && !teamIds.includes(onlyTeam)) problems.push('אפשר להוסיף רק חלקים של הצוות שלך');

  const weight = number(column('unit_weight_g')), days = number(column('count_interval_days'));
  if (weight === 0) problems.push('משקל יחידה: צריך להיות יותר מ-0');
  if (days !== null && !(Number.isInteger(days) && days >= 1 && days <= 730)) problems.push('ספירה כל 1 עד 730 ימים, במספר שלם');
  return {
    problems,
    part: {
      name, item_type_id: type?.id ?? 0, teams: [...new Set(teamIds)], quantity: number(column('quantity')) || null, home: null,
      description: text(column('description')), sku: text(column('sku')), unit_weight_g: weight, unit_price: number(column('unit_price')),
      purchase_url: url('purchase_url'), cad_url: url('cad_url'), count_interval_days: days, notes: text(column('notes')),
    },
  };
}
