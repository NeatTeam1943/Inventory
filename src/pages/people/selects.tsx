import { LabelOptions, Options } from '../../components/ui';
import { POSITIONS, positionLabel } from '../../lib/labels';
import type { Position, Team } from '../../lib/types';

/** One team, or '' for none. */
export function TeamSelect({ teams, none, value, onChange }: { teams: Team[]; none: string; value: string; onChange: (id: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{none}</option>
      <Options of={teams} />
    </select>
  );
}

export function PositionSelect({ value, onChange, positions = POSITIONS }: { value: Position; onChange: (p: Position) => void; positions?: Position[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Position)}>
      <LabelOptions values={positions} labels={positionLabel} />
    </select>
  );
}

/** The positions this person may give to someone new: only who controls permissions makes mentors. */
export const positionsToGive = (can: (perm: string) => boolean) => POSITIONS.filter((p) => p !== 'mentor' || can('users.grant_permissions'));
