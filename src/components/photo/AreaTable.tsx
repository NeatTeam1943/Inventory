import type { MouseEvent } from 'react';
import type { Area } from './areas';

/** The areas beside the photo: their names, and buttons to mark one again or to take it off. */
export function AreaTable({ areas, isLit, target, onSelect, onTarget, onPatch, onDelete }: {
  areas: Area[]; isLit: (a: Area) => boolean; target: string | null;
  onSelect: (key: string) => void; onTarget: (key: string | null) => void;
  onPatch: (key: string, change: Partial<Area>) => void; onDelete: (key: string) => void;
}) {
  // the buttons are inside the row, and pressing the row selects it
  const only = (action: () => void) => (e: MouseEvent) => { e.stopPropagation(); action(); };
  return (
    <table className="plain areas">
      <tbody>
        {areas.map((a, i) => (
          <tr key={a.key} className={isLit(a) ? 'sel' : ''} onClick={() => onSelect(a.key)}>
            <td className="nowrap">{i + 1}.</td>
            <td><input value={a.name} onChange={(e) => onPatch(a.key, { name: e.target.value })} aria-label="שם" placeholder="שם" /></td>
            <td className="nowrap">
              <button type="button" className={target === a.key ? 'primary' : ''} onClick={only(() => onTarget(target === a.key ? null : a.key))}>
                {a.rect ? 'סימון מחדש' : 'לסמן'}
              </button>{' '}
              {(a.rect || !a.id) && (
                // a saved area may hold parts, so only its square is taken off
                <button type="button" className="link" onClick={only(() => (a.id ? onPatch(a.key, { rect: null }) : onDelete(a.key)))}>
                  {a.id ? 'הסרה' : 'מחיקה'}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
