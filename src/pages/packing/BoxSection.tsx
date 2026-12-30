import type { ReactNode } from 'react';
import type { Round } from '../../lib/packing';
import { placeName } from '../../lib/placeNames';
import type { PackingContainer } from '../../lib/types';

/** One box of the list with its lines. An action that is missing can't be done now. */
export function BoxSection({ box, round, disabled, onCheck, onAdd, onRemove, children }: {
  box: PackingContainer; round: Round; disabled: boolean; onCheck: (box: PackingContainer, on: boolean) => void;
  onAdd?: () => void; onRemove?: () => void; children: ReactNode;
}) {
  return (
    <section className={box.stayed ? 'container stayed' : 'container'}>
      <div className="box-head">
        <h2>
          <label className="check">
            {round.isEvent && !box.stayed && (
              <input type="checkbox" checked={box.checked} disabled={disabled} onChange={(e) => onCheck(box, e.target.checked)} />
            )}
            {round.isReturn ? placeName(box.location_id, box.name) : box.name}
            {box.stayed && <span className="team-tag give-back">לא נלקח</span>}
          </label>
        </h2>
        {(onAdd || onRemove) && (
          <div className="box-actions">
            {onAdd && <button className="link" onClick={onAdd}>+ פריט לארגז</button>}
            {onRemove && <button className="link" onClick={onRemove}>הסרת הארגז</button>}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
