import { useState } from 'react';
import { createPortal } from 'react-dom';
import { openInstallPrompt, useInstallWay } from '../lib/install';
import { Icon } from './Brand';
import { Modal } from './ui';

const HIDDEN = 'teamlay-install-hidden';

/** Shown only where the app can be installed and isn't yet. */
export function InstallButton({ className, icon }: { className?: string; icon?: boolean }) {
  const way = useInstallWay();
  const [help, setHelp] = useState(false);
  if (!way) return null;
  const label = 'התקנה כאפליקציה';
  return (
    <>
      <button className={className} onClick={() => (way === 'ios' ? setHelp(true) : openInstallPrompt())} title={label} aria-label={label}>
        <Icon name="install" size={18} />{!icon && <span>{label}</span>}
      </button>
      {help && createPortal(<IosHelp onClose={() => setHelp(false)} />, document.body)}
    </>
  );
}

function IosHelp({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="התקנה באייפון" onClose={onClose}>
      <ol className="install-steps">
        <li>לוחצים על כפתור השיתוף <Icon name="share" size={18} /> של הדפדפן. אם לא רואים אותו, הוא בתוך כפתור שלוש הנקודות.</li>
        <li>גוללים ובוחרים <b>הוספה למסך הבית</b>.</li>
        <li>לוחצים <b>הוספה</b>. בפתיחה הראשונה מהמסך נכנסים שוב עם Google.</li>
      </ol>
      <div className="actions"><button className="primary" onClick={onClose}>הבנתי</button></div>
    </Modal>
  );
}

/** One line on phones, until it is closed. The button also stays at the end of the tour. */
export function InstallBar() {
  const way = useInstallWay();
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDDEN) === '1');
  if (!way || hidden) return null;
  return (
    <div className="install-bar">
      <span>TeaMlay במסך הבית</span>
      <InstallButton className="primary" />
      <button className="icon" aria-label="סגירה" onClick={() => { localStorage.setItem(HIDDEN, '1'); setHidden(true); }}>✕</button>
    </div>
  );
}
