import type { Me, Permission, Person, Position, Team } from '../types';
import { firstRow, from, rows, rpc } from './client';

/** Who I am, joining, and managing people (users.approve / users.edit_membership / users.grant_permissions). */
export const peopleApi = {
  me: () => firstRow<Me>(from('me')),
  claimMyProfile: () => rpc<boolean>('claim_my_profile'),
  requestJoin: (name: string, team: string | null) =>
    rpc<string>('request_join', { p_full_name: name, p_team: team }),

  people: () => rows<Person>(from('people').order('full_name')),
  decideUser: (id: string, approve: boolean, team: string | null, position: Position, link: string | null) =>
    rpc('decide_user', { p_user: id, p_approve: approve, p_team: team, p_position: position, p_link: link }),
  saveUser: (p: Person) => rpc('save_user', {
    p_user: p.id, p_full_name: p.full_name, p_team: p.team, p_position: p.position, p_is_admin: p.is_admin, p_status: p.status,
  }),
  inviteUser: (name: string, email: string, team: string | null, position: Position) =>
    rpc<string>('invite_user', { p_full_name: name, p_email: email, p_team: team, p_position: position }),

  permissions: () => rows<Permission>(from('permissions').order('sort')),
  setRolePermission: (role: string, perm: string, on: boolean) =>
    rpc('set_role_permission', { p_role: role, p_perm: perm, p_on: on }),

  teams: () => rows<Team>(from('teams').order('sort')),
  saveTeam: (t: Partial<Team>) => rpc('save_team', {
    p_id: t.id, p_name: t.name, p_kind: t.kind ?? 'team', p_sort: t.sort ?? 0, p_active: t.active ?? true,
  }),
};
