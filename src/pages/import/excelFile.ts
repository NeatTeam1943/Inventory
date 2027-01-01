import readExcelFile from 'read-excel-file/browser';
import writeExcelFile from 'write-excel-file/browser';
import type { ItemType, Team } from '../../lib/types';
import { ANSWERS_SHEET, COLUMNS, SHEET } from './columns';

export type CellValue = string | number | boolean | Date | null;

/** The rows of the sheet of parts, or of the first one in a file that was not made from our template. */
export async function readCells(file: File): Promise<CellValue[][]> {
  try {
    const sheets = await readExcelFile(file);
    return (sheets.find((s) => s.sheet === SHEET) ?? sheets[0]).data as CellValue[][];
  } catch {
    throw new Error('לא הצלחנו לקרוא את הקובץ. צריך קובץ אקסל מסוג ‎.xlsx (ב-Google Sheets: קובץ ← הורדה ← Microsoft Excel).');
  }
}

const head = (value: string) => ({ value, fontWeight: 'bold' as const });

/** An empty file to fill, with one example, and a second sheet with the types and teams there are. */
export async function downloadTemplate(itemTypes: ItemType[], teams: Team[]) {
  const types = itemTypes.filter((t) => t.active).map((t) => t.name);
  const names = teams.filter((t) => t.active).map((t) => t.name);
  const example = COLUMNS.map((c) => (c.key === 'item_type_id' ? types[0] : c.example) || null);
  const answers = Array.from({ length: Math.max(types.length, names.length) }, (_, i) => [types[i] ?? null, names[i] ?? null]);
  await writeExcelFile([
    { sheet: SHEET, data: [COLUMNS.map((c) => head(c.title)), example], columns: COLUMNS.map((c) => ({ width: c.width })), rightToLeft: true, stickyRowsCount: 1 },
    { sheet: ANSWERS_SHEET, data: [[head('סוג חלק'), head('תחום אחריות')], ...answers], columns: [{ width: 20 }, { width: 20 }], rightToLeft: true },
  ]).toFile('teamlay-parts.xlsx');
}
