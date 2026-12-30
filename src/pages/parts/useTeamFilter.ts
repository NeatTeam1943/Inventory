import { useState } from 'react';
import { useSession } from '../../lib/session';
import { GENERAL } from '../../lib/teams';
import type { Me, Team } from '../../lib/types';

// The list opens on the parts of my team and the general ones, which are for everyone (issue 99).
// Captains, mentors and admins work with all the teams, so for them nothing is filtered.
function myTeamFilter(me: Me | null, teams: Team[]): string[] {
  if (!me?.team || me.is_admin || me.position === 'captain' || me.position === 'mentor') return [];
  return teams.some((t) => t.id === me.team) ? [me.team, GENERAL] : [];
}

// What was picked instead is kept until the site is opened again, also when coming back from a part's page.
let picked: { who: string; ids: string[] } | null = null;

/** The teams whose parts are listed. None = all of them. */
export function useTeamFilter(): [string[], (ids: string[]) => void] {
  const { me, teams } = useSession();
  const [ids, setIds] = useState(() => (picked && picked.who === me?.id ? picked.ids : myTeamFilter(me, teams)));
  const pick = (next: string[]) => {
    if (me) picked = { who: me.id, ids: next };
    setIds(next);
  };
  return [ids, pick];
}
