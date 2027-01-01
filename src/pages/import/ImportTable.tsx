import { PlaceSelect } from '../../components/PlaceSelect';
import { Check } from '../../components/ui';
import { orNull } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { useSession } from '../../lib/session';
import { nameOfTeam } from '../../lib/teams';
import type { ImportRow } from './readRows';
import { whyNot, type Import } from './useImport';

/** What was read from the file, before anything is saved. Homes are chosen here, one by one or for several rows together. */
export function ImportTable({ file }: { file: Import }) {
  const { locations } = useSession();
  const { rows, ready, ticked, tick, setHome } = file;
  const places = locations.filter((l) => l.active && l.kind === 'storage');
  const allLines = ready.map((r) => r.line);
  return (
    <>
      {ready.length > 0 && (
        <div className="import-homes">
          <Check checked={ticked.size === allLines.length} onChange={(on) => tick(allLines, on)}>סימון הכול</Check>
          {ticked.size > 0
            ? <span className="inline">בית ל-{ticked.size} השורות המסומנות: <PlaceSelect label="בית לשורות המסומנות" empty="בחירה…" options={places} value={homeOf(ready, ticked)} onChange={(id) => setHome(ticked, orNull(id))} /></span>
            : <span className="muted">מסמנים כמה שורות כדי לבחור להן בית ביחד.</span>}
        </div>
      )}
      <table className="parts plain stack import-rows">
        <thead><tr><th></th><th>שם</th><th>סוג</th><th>תחום אחריות</th><th>כמות</th><th>בית</th></tr></thead>
        <tbody>
          {(rows ?? []).map((r) => (
            <Row key={r.line} row={r} isTicked={ticked.has(r.line)} onTick={(on) => tick([r.line], on)}>
              <PlaceSelect label={`בית של ${r.part.name}`} empty="בלי בית" options={places} value={r.part.home ?? ''} onChange={(id) => setHome(new Set([r.line]), orNull(id))} />
            </Row>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** The home that all the ticked rows have, or none when they differ. */
function homeOf(rows: ImportRow[], ticked: Set<number>) {
  const homes = new Set(rows.filter((r) => ticked.has(r.line)).map((r) => r.part.home));
  return homes.size === 1 ? [...homes][0] ?? '' : '';
}

function Row({ row, isTicked, onTick, children }: { row: ImportRow; isTicked: boolean; onTick: (on: boolean) => void; children: React.ReactNode }) {
  const { itemTypes, teams } = useSession();
  const { part, line } = row;
  const problem = whyNot(row);
  const needsHome = !problem && part.quantity !== null && part.home === null;
  return (
    <tr className={problem ? 'left-out' : ''}>
      <td>{!problem && <input type="checkbox" checked={isTicked} onChange={(e) => onTick(e.target.checked)} aria-label={`סימון ${part.name}`} />}</td>
      <td data-label="שם">
        <strong>{part.name || `שורה ${line}`}</strong>
        {problem && <div className={row.exists ? 'muted' : 'bad'}>{problem}{!row.exists && part.name && ` (שורה ${line})`}</div>}
      </td>
      <td data-label="סוג">{itemTypes.find((t) => t.id === part.item_type_id)?.name}</td>
      <td data-label="תחום אחריות">{part.teams.map((t) => nameOfTeam(teams, t)).join(', ') || 'כללי'}</td>
      <td data-label="כמות">{part.quantity === null ? '' : fmtQty(part.quantity)}</td>
      <td data-label="בית">{!problem && children}{needsHome && <div className="warn">כדי לרשום את הכמות צריך לבחור בית</div>}</td>
    </tr>
  );
}
