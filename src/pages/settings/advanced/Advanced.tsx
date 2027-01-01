import { useSession } from '../../../lib/session';
import { AreaLabelChoice } from './AreaLabelChoice';
import { Lookups } from './Lookups';
import { PermissionMatrix } from './PermissionMatrix';
import { Teams } from './Teams';

/** What is set once and rarely changes: permissions, teams, states and item types. People are on the people page. */
export function Advanced() {
  const { can } = useSession();
  return (
    <>
      {can('inventory.manage') && <AreaLabelChoice />}
      {can('users.grant_permissions') && <PermissionMatrix />}
      {can('users.edit_membership') && <Teams />}
      {can('inventory.manage') && <Lookups />}
    </>
  );
}
