import { Link } from 'react-router-dom';
import { ErrorBox } from '../../components/ui';
import { LabelPicker } from './LabelPicker';
import { LabelSheet } from './LabelSheet';
import { useLabels, type LabelsOf } from './useLabels';

const KINDS: [LabelsOf, string][] = [['locations', 'מקומות'], ['items', 'חלקים וכלים']];

// Printable QR labels. Scanning one with the phone camera opens that place
// (or part) in Teamlay, so in the workshop nobody has to search for it.
export function LabelsPage() {
  const { what, setWhat, error, choices, picked, pick, labels } = useLabels();
  return (
    <div className="page">
      <div className="page-head no-print">
        <div>
          <h1>תוויות QR</h1>
          <p className="muted">מדפיסים, מדביקים על הארון או הארגז, ומי שסורק עם המצלמה של הטלפון מגיע ישר לדף שלו.</p>
        </div>
        <div className="actions">
          <div className="chips">
            {KINDS.map(([kind, name]) => <button key={kind} className={what === kind ? 'chip on' : 'chip'} onClick={() => setWhat(kind)}>{name}</button>)}
          </div>
          <button className="primary" data-tour="print" disabled={!labels.length} onClick={() => window.print()}>הדפסה ({labels.length})</button>
        </div>
      </div>
      <ErrorBox error={error} />
      <LabelPicker choices={choices} picked={picked} onPick={pick} />
      {labels.length > 0 && <h2 className="no-print">תצוגה לפני הדפסה</h2>}
      <LabelSheet labels={labels} />
      {!labels.length && <p className="muted no-print">בוחרים למעלה מה להדפיס. <Link to="/locations">חזרה למקומות</Link></p>}
    </div>
  );
}
