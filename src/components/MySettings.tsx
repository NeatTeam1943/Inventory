import { useState } from 'react';
import { createPortal } from 'react-dom';
import { setSwipeOn, useSwipeOn } from '../lib/swipeTabs';
import { useSession } from '../lib/session';
import { Modal } from './ui';

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');

/** The person's initials in the header open their own settings. On a phone, signing out is there too. */
export function MySettingsButton() {
  const { me, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const swipe = useSwipeOn();
  if (!me) return null;
  return (
    <>
      <button className="avatar" onClick={() => setOpen(true)} title={`${me.full_name}: ההגדרות שלי`} aria-label="ההגדרות שלי">{initials(me.full_name)}</button>
      {open && createPortal(
        <Modal title="ההגדרות שלי" onClose={() => setOpen(false)}>
          <p className="muted">{me.full_name}</p>
          <label className="check">
            <input type="checkbox" checked={swipe} onChange={(e) => setSwipeOn(e.target.checked)} /> בטלפון: החלקה לצדדים עוברת בין הדפים
          </label>
          <p className="muted">רק אצלך, במכשיר הזה.</p>
          <div className="actions"><button onClick={signOut}>יציאה מהחשבון</button></div>
        </Modal>, document.body)}
    </>
  );
}
