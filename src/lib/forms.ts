/** What a list of choices holds: an id, or '' while nothing is picked. */
export type PickedId = number | '';

export const toPickedId = (value: string): PickedId => (value ? Number(value) : '');
export const orNull = (id: PickedId): number | null => (id === '' ? null : id);
