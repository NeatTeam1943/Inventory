import { useRef, useState } from 'react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';

export interface PartDraft { name: string; typeId: number | undefined; team: string }

/** A part that is not in the list yet, made together with its first units (issue 130). */
export function useNewPart(placeId: number | undefined) {
  const { itemTypes, locations, me, can } = useSession();
  const anyTeam = can('inventory.edit_all');
  const [draft, setDraft] = useState<PartDraft | null>(null);   // null = an existing part is picked
  const savedId = useRef<number>();   // made already, and a later step failed: the next try must not make a second one

  const start = (name: string) => setDraft({
    name,
    typeId: itemTypes.find((t) => t.active)?.id,
    // usually the team of the cabinet; who edits only for their own team can't choose another
    team: (anyTeam ? locations.find((l) => l.id === placeId)?.team_id : me?.team) ?? '',
  });

  /** Saves the part, with its permanent place if it has one, and tells its id. */
  const save = async (home: number | null): Promise<number> => {
    if (!draft) throw new Error('אין חלק חדש לשמירה');
    const id = await api.saveItem({ id: savedId.current, name: draft.name, item_type_id: draft.typeId, teams: draft.team ? [draft.team] : [] });
    savedId.current = id;
    if (home !== null) await api.setHome(id, home, null, null, null);
    return id;
  };

  return {
    mayCreate: anyTeam || (can('inventory.edit_team') && Boolean(me?.team)),
    anyTeam, draft, setDraft, start, save,
    cancel: () => setDraft(null),
    isReady: draft !== null && draft.name.trim() !== '' && draft.typeId !== undefined,
  };
}
export type NewPart = ReturnType<typeof useNewPart>;
