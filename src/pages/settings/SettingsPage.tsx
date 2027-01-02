import { Navigate, NavLink } from 'react-router-dom';
import { NoAccess } from '../../components/ui';
import { useSession } from '../../lib/session';
import { Advanced } from './advanced/Advanced';
import { ItemTemplates } from './templates/ItemTemplates';

/** The settings of the whole site. What each person sets for themselves is in components/MySettings. */
export function SettingsPage({ part }: { part: 'templates' | 'advanced' }) {
  const { can } = useSession();
  const seesTemplates = can('inventory.manage');
  if (!seesTemplates && !can('users.grant_permissions')) return <NoAccess />;
  if (part === 'templates' && !seesTemplates) return <Navigate to="/settings/advanced" replace />;
  return (
    <div className="page narrow">
      <h1>הגדרות</h1>
      {seesTemplates && (
        <nav className="subtabs" aria-label="הגדרות">
          <NavLink to="/settings" end>תבניות</NavLink>
          <NavLink to="/settings/advanced">מתקדם</NavLink>
        </nav>
      )}
      {part === 'templates' ? <ItemTemplates /> : <Advanced />}
    </div>
  );
}
