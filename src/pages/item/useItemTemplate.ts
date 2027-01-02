import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { missingIn, nameFrom } from '../../lib/itemTemplates';
import type { ItemTemplate } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import type { SetField } from './useItemDraft';

/** The template a new part starts from, and its answers, which write the name of the part (issue 141).
 *  The template stays for the next part ("save and another one"); `visit` tells that a new one started. */
export function useItemTemplate(visit: string, name: string, set: SetField) {
  const { data } = useLoad(() => api.itemTemplates(), [], 'item-templates');
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [values, setValues] = useState<string[]>([]);
  useEffect(() => setValues([]), [visit]);
  const templates = (data ?? []).filter((t) => t.active);
  const picked = templates.find((t) => t.id === pickedId);

  const isOwnName = picked !== undefined && name.trim() === nameFrom(picked, values);   // written by the template, not by hand

  const pick = (t: ItemTemplate | undefined) => {
    setValues([]);
    setPickedId(t?.id ?? null);
    if (t) set('name', t.name);
    else if (isOwnName) set('name', '');
    if (t?.item_type_id) set('item_type_id', t.item_type_id);
  };
  const fill = (next: string[]) => {
    setValues(next);
    if (picked) set('name', nameFrom(picked, next));
  };
  // who wrote another name by hand doesn't need the fields
  const missing = isOwnName ? missingIn(picked, values) : [];
  return { templates, picked, pick, values, fill, missing };
}

export type PickedTemplate = ReturnType<typeof useItemTemplate>;
