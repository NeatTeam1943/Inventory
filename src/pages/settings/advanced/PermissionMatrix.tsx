import { ErrorBox } from '../../../components/ui';
import { api } from '../../../lib/api';
import { roleLabel, ROLES } from '../../../lib/labels';
import { useSession } from '../../../lib/session';
import { useAction } from '../../../lib/useAction';
import { useLoad } from '../../../lib/useLoad';

// the BOM is off the site (issue 77); its tables and permission stay in the database
const OFF_THE_SITE = 'inventory.bom';

export function PermissionMatrix() {
  const { data, error, reload } = useLoad(() => api.permissions(), []);
  const { reloadMe } = useSession();
  const action = useAction();
  const permissions = (data ?? []).filter((p) => p.key !== OFF_THE_SITE);
  const allow = (role: string, permission: string, on: boolean) =>
    action.run(() => api.setRolePermission(role, permission, on), () => { reload(); reloadMe(); });
  return (
    <>
      <h2>הרשאות לפי תפקיד</h2>
      <p className="muted">"מנהל/ת מערכת" = כל מי שמסומן/ת כמנהל/ת בדף האנשים, בנוסף לתפקיד שלו/ה.</p>
      <ErrorBox error={error ?? action.error} />
      <div className="table-scroll">
        <table className="parts plain matrix">
          <thead><tr><th>הרשאה</th>{ROLES.map((r) => <th key={r}>{roleLabel[r]}</th>)}</tr></thead>
          <tbody>
            {permissions.map((p) => (
              <tr key={p.key}>
                <td>{p.label} <span className="muted">· {p.grp}</span></td>
                {ROLES.map((r) => (
                  <td key={r}><input type="checkbox" disabled={action.busy} checked={p.roles.includes(r)} onChange={(e) => allow(r, p.key, e.target.checked)} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
