import type { Team } from '../lib/types';
import { Options } from './ui';

/** One team, or '' for none. */
export function TeamSelect({ teams, none, value, onChange }: { teams: Team[]; none: string; value: string; onChange: (id: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{none}</option>
      <Options of={teams} />
    </select>
  );
}
