import { useSession } from '../../lib/session';
import { TeamSelect } from '../TeamSelect';
import { Field, Options } from '../ui';
import type { NewPart, PartDraft } from './useNewPart';

/** Only what a new part must have. The rest (weight, link, photo) can be filled later on its page. */
export function NewPartFields({ part }: { part: NewPart }) {
  const { itemTypes, teams } = useSession();
  const { draft, setDraft } = part;
  if (!draft) return null;
  const set = (change: Partial<PartDraft>) => setDraft({ ...draft, ...change });
  return (
    <div className="new-part">
      <div className="new-part-head">
        <strong>חלק חדש</strong>
        <button type="button" className="link" onClick={part.cancel}>לבחור חלק קיים</button>
      </div>
      <Field label="שם *"><input autoFocus={!draft.name} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="סוג חלק *">
        <select value={draft.typeId ?? ''} onChange={(e) => set({ typeId: Number(e.target.value) })}>
          <Options of={itemTypes.filter((t) => t.active)} />
        </select>
      </Field>
      {part.anyTeam && (
        <Field label="תחום אחריות"><TeamSelect teams={teams} none="כללי" value={draft.team} onChange={(team) => set({ team })} /></Field>
      )}
      <small className="muted">משקל, קישור לקנייה ותמונה אפשר להוסיף אחר כך בדף של החלק.</small>
    </div>
  );
}
