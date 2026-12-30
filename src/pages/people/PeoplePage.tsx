import { Empty, ErrorBox, NoAccess } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { Invite } from './Invite';
import { JoinRequest } from './JoinRequest';
import { PeopleTable } from './PeopleTable';

export function PeoplePage() {
  const { can } = useSession();
  const { data, error, reload } = useLoad(() => api.people(), []);
  const action = useAction();
  if (!can('users.approve') && !can('users.edit_membership')) return <NoAccess />;
  const people = data ?? [];
  const pending = people.filter((p) => p.status === 'pending');
  const invited = people.filter((p) => p.invited && p.status === 'active');
  return (
    <div className="page">
      <h1>אנשים</h1>
      <ErrorBox error={error ?? action.error} />
      {can('users.approve') && (
        <>
          <h2 data-tour="requests">בקשות הצטרפות</h2>
          {pending.length === 0 && <Empty>אין בקשות.</Empty>}
          {pending.map((p) => <JoinRequest key={p.id} person={p} invited={invited} action={action} onDone={reload} />)}
        </>
      )}
      {can('users.edit_membership') && <Invite action={action} onDone={reload} />}
      <PeopleTable people={people.filter((p) => p.status !== 'pending' && p.status !== 'rejected')} action={action} onDone={reload} />
    </div>
  );
}
