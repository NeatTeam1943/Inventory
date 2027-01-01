import { Link } from 'react-router-dom';
import { BackLink, ErrorBox, NoAccess } from '../../components/ui';
import { useSession } from '../../lib/session';
import { ImportTable } from './ImportTable';
import { useImport } from './useImport';

const parts = (n: number) => (n === 1 ? 'חלק אחד' : `${n} חלקים`);

/** Many new parts from an Excel file (issue 148). */
export function ImportPage() {
  const { can } = useSession();
  const file = useImport();
  if (!can('inventory.edit_team') && !can('inventory.edit_all')) return <NoAccess />;
  const { rows, ready, withoutHome, added, busy } = file;
  const leftOut = (rows?.length ?? 0) - ready.length;
  return (
    <div className="page">
      <BackLink to="/item/new">חזרה לחלק חדש</BackLink>
      <h1>הוספת חלקים מאקסל</h1>
      {added !== null && <p role="status"><span className="ok">✓ נוספו {parts(added)}.</span> <Link to="/">לרשימת החלקים</Link></p>}
      <ol className="import-steps">
        <li>מורידים את הקובץ לדוגמה, וממלאים שורה לכל חלק. חובה רק שם וסוג חלק.</li>
        <li>מעלים אותו לכאן, ובוחרים לכל חלק איפה הוא גר.</li>
        <li>בודקים ושומרים. עד אז שום דבר לא נכנס למערכת.</li>
      </ol>
      <div className="actions">
        <button disabled={busy} onClick={file.download}>הורדת קובץ לדוגמה</button>
        <label className="button primary">העלאת קובץ
          <input type="file" hidden disabled={busy} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';   // so the same file can be chosen again after a fix
              if (picked) void file.open(picked);
            }} />
        </label>
      </div>
      <ErrorBox error={file.error} />
      {rows && (
        <>
          <h2><bdi>{file.fileName}</bdi></h2>
          <p>
            {ready.length > 0 ? `${parts(ready.length)} ייכנסו למערכת.` : 'אין בקובץ חלקים חדשים שאפשר להוסיף.'}
            {leftOut > 0 && ` ${leftOut === 1 ? 'שורה אחת לא תיכנס' : `${leftOut} שורות לא ייכנסו`}, והסיבה כתובה לידן. אפשר לתקן בקובץ ולהעלות שוב: מה שכבר נוסף ידולג.`}
          </p>
          <ImportTable file={file} />
          {ready.length > 0 && (
            <div className="actions import-save">
              <button className="primary" disabled={busy || withoutHome.length > 0} onClick={file.save}>הוספת {parts(ready.length)}</button>
              {withoutHome.length > 0 && <span className="warn">ל-{parts(withoutHome.length)} יש כמות ועוד אין בית.</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
