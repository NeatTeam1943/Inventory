import type { PackingItem, PackingList, PackingStatus } from './types';

// The rounds of a checklist: packing at the workshop, packing at the event, and unpacking.

interface Move { to: PackingStatus; label: string }
/** What closes the round a list is in, and what opens it again. */
export const nextStep: Partial<Record<PackingStatus, Move & { back?: Move }>> = {
  packing_out: { to: 'packed_out', label: 'הכל ארוז לקראת היציאה' },
  packed_out: { to: 'packing_home', label: 'איפוס הצ׳קליסט לאריזה הביתה', back: { to: 'packing_out', label: 'פתיחה מחדש' } },
  packing_home: { to: 'packed_home', label: 'הכל ארוז לקראת חזרה לסדנה' },
  packed_home: { to: 'unpacking', label: 'פריקה בסדנה עם צ׳קליסט', back: { to: 'packing_home', label: 'פתיחה מחדש' } },
  unpacking: { to: 'unpacked', label: 'הכל פרוק בסדנה' },
};

const CLOSED: PackingStatus[] = ['packed_out', 'packed_home', 'unpacked'];

/** What kind of list this is, and which round it is in. */
export function roundOf({ kind, is_template, status }: PackingList) {
  const isReturn = kind === 'return';
  const isUnpacking = status === 'unpacking';   // here a tick sends the part home
  return {
    isReturn,
    isTemplate: is_template,
    isEvent: !is_template && !isReturn,
    isPackingOut: status === 'packing_out',
    isPackingHome: status === 'packing_home',
    isUnpacking,
    isOver: status === 'unpacked',
    isLocked: CLOSED.includes(status),
    sendsHome: isUnpacking || isReturn,
  };
}
export type Round = ReturnType<typeof roundOf>;

/** What a line still waits for: not lent, not left behind and not lost. */
export const toPack = (i: PackingItem) => i.quantity - i.lent - i.missing;
export const leftBehind = (i: PackingItem) => i.missing - i.lost;
export const isOpen = (i: PackingItem) => !i.checked && toPack(i) > 0;

/** What happens to the parts that are not ticked, in the round the list is in. */
export function fateOfTheRest({ isPackingOut, isPackingHome, isReturn }: Round): string {
  if (isPackingOut) return 'הפריטים יסומנו "לא לוקחים", ובמערכת יישארו במקום שלהם.';
  if (isPackingHome) return 'במערכת הפריטים יישארו רשומים בארגז.';
  if (isReturn) return 'במערכת הפריטים יישארו רשומים איפה שהם עכשיו.';
  return 'במערכת הפריטים יירשמו כאילו חזרו למקום הקבוע שלהם.';
}

/** Teams are usually written as just their number. */
export const teamName = (t: string) => (/^\d+$/.test(t.trim()) ? `קבוצה ${t.trim()}` : t);
export const toTeam = (t: string) => (teamName(t).startsWith('קבוצ') ? `ל${teamName(t)}` : `ל-${t}`);
