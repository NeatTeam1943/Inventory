import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { guideSeen, markGuideSeen } from '../../lib/guide/progress';
import { Icon } from '../brand';
import { Guide } from './Guide';

// The guide to the site, for someone new or someone who forgot (issue 84). A window lists its
// chapters; each one is a few steps on the real pages. It opens by itself once per browser, only
// on the parts page, so a scanned label is never interrupted; the "?" button in the header opens
// it again. It only shows things: nothing is pressed or changed.
export function TourButton() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (pathname === '/' && !guideSeen()) setOpen(true);
    // only where the visit starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => { markGuideSeen(); setOpen(false); };
  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} title="הדרכה" aria-label="הדרכה"><Icon name="help" size={19} /></button>
      {open && createPortal(<Guide onClose={close} />, document.body)}
    </>
  );
}
