import type { ItemTemplate, TemplateField } from './types';

// A template writes the name of a new part from a few short answers, always the same way:
// "בורג" with הברגה, אורך (אינץ') and ראש gives "בורג 10-32, אורך 1 אינץ', אלן".

export const FIELD_KINDS: TemplateField['kind'][] = ['choice', 'number', 'text'];
export const KIND_LABELS: Record<TemplateField['kind'], string> = { choice: 'בחירה מרשימה', number: 'מספר', text: 'טקסט חופשי' };

export const blankField = (): TemplateField => ({ label: '', kind: 'choice', options: [], unit: '', in_name: false, required: false });

/** What the person is asked: "אורך (אינץ') *". */
export const askedLabel = ({ label, unit, required }: TemplateField): string =>
  `${label || 'שדה בלי שם'}${unit && unit !== label ? ` (${unit})` : ''}${required ? ' *' : ''}`;

type Form = Pick<ItemTemplate, 'name' | 'fields'>;
const clean = (parts: string[]) => parts.map((p) => p.trim()).filter(Boolean);

/** Fields that were not filled are left out. */
export function nameFrom({ name, fields }: Form, values: string[]): string {
  const filled = fields.map((f, i) => {
    const value = values[i]?.trim();
    return value ? clean([f.in_name ? f.label : '', value, f.unit]).join(' ') : '';
  });
  return clean([name, clean(filled).join(', ')]).join(' ');
}

/** A name that the template could write, to show what it does. */
export const exampleOf = (form: Form): string =>
  nameFrom(form, form.fields.map((f) => f.options[0] ?? (f.kind === 'number' ? '24' : '…')));

/** The names of the fields that must be filled, and are not. */
export const missingIn = ({ fields }: Form, values: string[]): string[] =>
  fields.filter((f, i) => f.required && !values[i]?.trim()).map((f) => f.label);

/** Why it can't be saved yet, or null. The database checks the same. */
export function problemIn({ name, fields }: Form): string | null {
  if (!name.trim()) return 'חסר שם לתבנית';
  if (fields.some((f) => !f.label.trim())) return 'יש שדה בלי שם';
  const empty = fields.find((f) => f.kind === 'choice' && f.options.length === 0);
  return empty ? `לשדה ״${empty.label}״ אין עדיין תשובות לבחירה` : null;
}

/** Adds the answers in the text, separated by commas or lines, without the ones that are there already. */
export const addOptions = (options: string[], text: string): string[] => [...new Set([...options, ...clean(text.split(/[,\n]/))])];

/** The list with the thing at `at` one place up (-1) or down (1). */
export function moved<T>(list: T[], at: number, by: -1 | 1): T[] {
  const next = [...list];
  [next[at], next[at + by]] = [next[at + by], next[at]];
  return next;
}
