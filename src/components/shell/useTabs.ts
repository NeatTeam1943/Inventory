import { useSession } from '../../lib/session';
import type { IconName } from '../brand';

export interface Tab {
  to: string; icon: IconName; name: string;
  shortName?: string;   // on a phone, where there is less room
}

/** The main pages this person may open, in the order of the menu. */
export function useTabs(): Tab[] {
  const { can } = useSession();
  const tabs: (Tab | false)[] = [
    { to: '/', icon: 'parts', name: 'חלקים' },
    { to: '/locations', icon: 'places', name: 'מקומות' },
    { to: '/away', icon: 'away', name: 'מחוץ למקום', shortName: 'בחוץ' },
    { to: '/packing', icon: 'comp', name: 'צ׳קליסטים' },
    (can('users.approve') || can('users.edit_membership')) && { to: '/people', icon: 'people', name: 'אנשים' },
    (can('inventory.manage') || can('users.grant_permissions')) && { to: '/settings', icon: 'admin', name: 'הגדרות' },
  ];
  return tabs.filter((t): t is Tab => !!t);
}
