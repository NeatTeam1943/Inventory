// Amounts, dates and counts as people read them.

/** Up to 3 digits after the point, like the database: this text also goes back into the amount fields. */
export const fmtQty = (n: number) => String(Number(Number(n).toFixed(3)));
/** How much is in a place, in plain words (issue 40). */
export const fmtPieces = (n: number) => (Number(n) === 0 ? 'ריק' : Number(n) === 1 ? 'פריט אחד' : `${fmtQty(n)} פריטים`);
export const fmtAreas = (n: number) => (n === 1 ? 'אזור אחד' : `${n} אזורים`);

export const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('he-IL') : '');
export const fmtDateTime = (s: string | null) =>
  s ? new Date(s).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : '';
/** Today as yyyy-mm-dd, here and not in UTC. */
export const today = () => new Date().toLocaleDateString('sv');

const DAY_MS = 86_400_000;
/** A count whose time has come. */
export const isDue = (due: string | null) => due != null && new Date(due).getTime() <= Date.now();
export function countdown(due: string): string {
  if (isDue(due)) return 'צריך ספירה';
  const days = Math.ceil((new Date(due).getTime() - Date.now()) / DAY_MS);
  return days === 1 ? 'ספירה תוך יום' : days === 2 ? 'ספירה בעוד יומיים' : `ספירה בעוד ${days} ימים`;
}
