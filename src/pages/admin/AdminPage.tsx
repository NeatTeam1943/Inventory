import { NoAccess } from '../../components/ui';
import { useSession } from '../../lib/session';
import { AreaLabelChoice } from './AreaLabelChoice';
import { ItemTemplates } from './templates/ItemTemplates';
import { Lookups } from './Lookups';
import { PermissionMatrix } from './PermissionMatrix';
import { Teams } from './Teams';

// States, item types, teams and the permission matrix. People are on the people page.
export function AdminPage() {
  const { can } = useSession();
  if (!can('inventory.manage') && !can('users.grant_permissions')) return <NoAccess />;
  return (
    <div className="page narrow">
      <h1>ניהול</h1>
      {can('inventory.manage') && <AreaLabelChoice />}
      {can('users.grant_permissions') && <PermissionMatrix />}
      {can('users.edit_membership') && <Teams />}
      {can('inventory.manage') && <Lookups />}
      {can('inventory.manage') && <ItemTemplates />}
    </div>
  );
}
