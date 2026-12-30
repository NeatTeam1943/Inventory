import { NavLink } from 'react-router-dom';
import { useSession } from '../../lib/session';
import { Icon, ThemeToggle, Wordmark } from '../brand';
import { FeedbackButton } from '../feedback/FeedbackButton';
import { TourButton } from '../guide/TourButton';
import { InstallButton } from '../Install';
import { MySettingsButton } from '../MySettings';
import type { Tab } from './useTabs';

export function Header({ tabs }: { tabs: Tab[] }) {
  const { me, signOut } = useSession();
  return (
    <header className="top">
      <NavLink to="/" className="brand-link" aria-label="ראשי"><Wordmark /></NavLink>
      <nav className="mainnav">{tabs.map((t) => <TabLink key={t.to} tab={t} />)}</nav>
      <div className="who">
        <NavLink to="/scan" className="icon-btn scan-link" title="סריקת תווית QR" aria-label="סריקת תווית QR"><Icon name="scan" size={20} /></NavLink>
        <FeedbackButton />
        <TourButton />
        <InstallButton icon className="icon-btn hide-sm" />
        <ThemeToggle />
        <MySettingsButton />
        <span className="who-name hide-sm">{me?.full_name}</span>
        <button className="icon-btn hide-sm" onClick={signOut} title="יציאה" aria-label="יציאה"><Icon name="out" size={18} /></button>
      </div>
    </header>
  );
}

function TabLink({ tab: { to, icon, name, shortName } }: { tab: Tab }) {
  return (
    <NavLink to={to} end={to === '/'}>
      <Icon name={icon} />
      {shortName ? <><span className="lg">{name}</span><span className="sm">{shortName}</span></> : <span>{name}</span>}
    </NavLink>
  );
}
