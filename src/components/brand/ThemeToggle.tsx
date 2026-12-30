import { useTheme } from '../../lib/theme';
import { Icon } from './Icon';

export function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const isNeat = theme === 'neat';
  const other = isNeat ? 'מצב רגיל' : 'Neat mode';
  return (
    <button className="theme-toggle" onClick={toggle} title={other} aria-label="החלפת מצב תצוגה">
      <Icon name={isNeat ? 'sun' : 'moon'} size={18} />
      <span className="hide-sm">{other}</span>
    </button>
  );
}
