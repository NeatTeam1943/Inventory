import { LabelOptions } from '../../components/ui';
import { POSITIONS, positionLabel } from '../../lib/labels';
import type { Position } from '../../lib/types';

export function PositionSelect({ value, onChange, positions = POSITIONS }: { value: Position; onChange: (p: Position) => void; positions?: Position[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Position)}>
      <LabelOptions values={positions} labels={positionLabel} />
    </select>
  );
}

/** The positions this person may give to someone new: only who controls permissions makes mentors. */
export const positionsToGive = (can: (perm: string) => boolean) => POSITIONS.filter((p) => p !== 'mentor' || can('users.grant_permissions'));
