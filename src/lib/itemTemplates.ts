import type { ItemTemplate } from './types';

// A template is written by mentors as one line of text, for example
//   הברגה: 10-32 | M3, אורך # אינץ', ראש: אלן | משושה
// Commas separate the fields. After a colon come the usual answers, separated by |.
// In the name of a field, # is the place of its value: "# שיניים" is written as "48 שיניים".

const VALUE = '#';

export interface TemplateField { label: string; pattern: string; options: string[] }

const clean = (parts: string[]) => parts.map((p) => p.trim()).filter(Boolean);

export const fieldsOf = (template: Pick<ItemTemplate, 'fields'>): TemplateField[] =>
  clean(template.fields.split(',')).map((text) => {
    const [name, ...answers] = text.split(':');
    const pattern = name.trim();
    return {
      // what comes after the value is its unit: "אורך # אינץ'" asks for "אורך (אינץ')"
      label: pattern.replace(/^#\s*/, '').replace(/\s*#\s*(.+)$/, ' ($1)').replace(VALUE, '').trim(),
      pattern: pattern.includes(VALUE) ? pattern : VALUE,
      options: clean(answers.join(':').split('|')),
    };
  });

/** "בורג 10-32, אורך 1 אינץ', אלן". Fields that were not filled are left out. */
export function nameFrom(template: Pick<ItemTemplate, 'name' | 'fields'>, values: string[]): string {
  const filled = fieldsOf(template).map((f, i) => {
    const value = values[i]?.trim();
    return value ? f.pattern.replace(VALUE, () => value) : '';   // a function: in a plain text $ has a meaning
  });
  return [template.name, clean(filled).join(', ')].join(' ').trim();
}
