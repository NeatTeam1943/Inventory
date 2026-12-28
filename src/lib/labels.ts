import type { AreaLabel, Kind, Location, PackingStatus, Position } from './types';

export const kindLabel: Record<Kind, string> = { storage: 'אחסון קבוע', temporary: 'מיקום זמני', competition: 'ארגז ליציאה' };
export const areaLabelName: Record<AreaLabel, string> = { name: 'שם האזור', content: 'מה יש בו' };
export const positionLabel: Record<Position, string> = {
  member: 'חבר/ת צוות', team_lead: 'רש"צ', captain: 'קפטן/ית', mentor: 'מנטור/ית',
};
export const roleLabel: Record<string, string> = { ...positionLabel, admin: 'מנהל/ת מערכת' };
export const packingStatusLabel: Record<PackingStatus, string> = {
  packing_out: 'אורזים ליציאה',
  packed_out: 'הכל ארוז לקראת היציאה',
  packing_home: 'אורזים חזרה לסדנה',
  packed_home: 'הכל ארוז לקראת חזרה לסדנה',
  unpacking: 'פורקים בסדנה',
  unpacked: 'הכל פרוק בסדנה',
};
export const actionLabel: Record<string, string> = {
  add: 'הוספה', remove: 'הורדה', move: 'הזזה', return: 'החזרה למקום', state_change: 'שינוי מצב', count: 'ספירה',
};
export const fmtQty = (n: number) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(2).replace(/\.?0+$/, ''));
// how much is in a place, in plain words (issue 40)
export const fmtPieces = (n: number) => (Number(n) === 0 ? 'ריק' : Number(n) === 1 ? 'פריט אחד' : `${fmtQty(n)} פריטים`);
export const fmtAreas = (n: number) => (n === 1 ? 'אזור אחד' : `${n} אזורים`);
export const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('he-IL') : '');
// a count whose time has come, and the countdown to it
export const isDue = (due: string | null) => due != null && new Date(due).getTime() <= Date.now();
export function countdown(due: string): string {
  if (isDue(due)) return 'צריך ספירה';
  const days = Math.ceil((new Date(due).getTime() - Date.now()) / 86_400_000);
  return days === 1 ? 'ספירה תוך יום' : days === 2 ? 'ספירה בעוד יומיים' : `ספירה בעוד ${days} ימים`;
}
export const fmtDateTime = (s: string | null) =>
  s ? new Date(s).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : '';
export const statusLabel: Record<string, string> = { pending: 'ממתין/ה לאישור', active: 'פעיל/ה', rejected: 'נדחה', archived: 'בארכיון' };

// Place names for display. Codes are an internal detail (issue 27): people see
// names, and an area shows its parent first ("ארון חשמל › מדף עליון").
let places = new Map<number, Location>();
let byCode = new Map<string, Location>();
export function setPlaces(all: Location[]) {
  places = new Map(all.map((l) => [l.id, l]));
  byCode = new Map(all.map((l) => [l.code, l]));
}
export function placeName(place: number | Location | null | undefined, fallback = ''): string {
  const l = typeof place === 'number' ? places.get(place) : place ?? undefined;
  if (!l) return fallback;
  const parent = l.parent_id ? places.get(l.parent_id) : undefined;
  return parent && parent.id !== l.id ? `${placeName(parent)} › ${l.name}` : l.name;
}
export const placeNameByCode = (code: string) => placeName(byCode.get(code), code);
