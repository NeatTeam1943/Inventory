/** Up and down in a list. `of` is the name of what moves, for screen readers. */
export function MoveButtons({ of, disabled = false, isFirst, isLast, onMove }: {
  of: string; disabled?: boolean; isFirst: boolean; isLast: boolean; onMove: (by: -1 | 1) => void;
}) {
  return (
    <span className="move-buttons">
      <button type="button" className="icon" disabled={disabled || isFirst} title="למעלה" aria-label={`${of}: למעלה`} onClick={() => onMove(-1)}>↑</button>
      <button type="button" className="icon" disabled={disabled || isLast} title="למטה" aria-label={`${of}: למטה`} onClick={() => onMove(1)}>↓</button>
    </span>
  );
}
