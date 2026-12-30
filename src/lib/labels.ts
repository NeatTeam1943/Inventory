import type { AreaLabel, Kind, PackingStatus, Position, ProfileStatus } from './types';

// The Hebrew names of the fixed values in the database.

export const kindLabel: Record<Kind, string> = { storage: 'אחסון קבוע', temporary: 'מיקום זמני', competition: 'ארגז ליציאה' };
export const KINDS = Object.keys(kindLabel) as Kind[];

export const areaLabelName: Record<AreaLabel, string> = { name: 'שם האזור', content: 'מה יש בו' };
export const AREA_LABELS = Object.keys(areaLabelName) as AreaLabel[];

export const positionLabel: Record<Position, string> = {
  member: 'חבר/ת צוות', team_lead: 'רש"צ', captain: 'קפטן/ית', mentor: 'מנטור/ית',
};
export const POSITIONS = Object.keys(positionLabel) as Position[];

/** What permissions are given to: every position, and whoever is marked as an admin. */
export const roleLabel: Record<Position | 'admin', string> = { ...positionLabel, admin: 'מנהל/ת מערכת' };
export const ROLES = Object.keys(roleLabel) as (Position | 'admin')[];

export const statusLabel: Record<ProfileStatus, string> = {
  pending: 'ממתין/ה לאישור', active: 'פעיל/ה', rejected: 'נדחה', archived: 'בארכיון',
};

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
