import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FEEDBACK_EVENT, keepFocus } from '../../lib/feedbackEvent';
import { watchSelects } from '../../lib/openSelect';
import { captureScreen } from '../../lib/screenshot';
import { Icon } from '../brand';
import { FeedbackDialog } from './FeedbackDialog';

// "Feedback" button: takes a screenshot of what is on screen, lets you draw on
// it, and sends it with a title and text. A GitHub workflow turns it into an
// issue in the project (the sender needs no GitHub account).
export function FeedbackButton() {
  const [shot, setShot] = useState<HTMLCanvasElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (busy || open) return;
    setBusy(true);
    try { setShot(await captureScreen()); } catch { setShot(null); }   // no screenshot is fine
    finally { setBusy(false); setOpen(true); }
  };
  const latest = useRef(start);
  latest.current = start;
  useEffect(() => {
    const on = () => { void latest.current(); };
    window.addEventListener(FEEDBACK_EVENT, on);
    return () => window.removeEventListener(FEEDBACK_EVENT, on);
  }, []);
  useEffect(watchSelects, []);
  return (
    <>
      <button className="icon-btn feedback-btn" data-no-shot onMouseDown={keepFocus} onClick={start} disabled={busy} title="משוב / דיווח על בעיה" aria-label="משוב">
        <Icon name="feedback" size={19} /><span className="hide-sm">{busy ? 'מצלם…' : 'משוב'}</span>
      </button>
      {/* on <body>, so it opens above any window that is already open */}
      {open && createPortal(<FeedbackDialog shot={shot} onClose={() => { setOpen(false); setShot(null); }} />, document.body)}
    </>
  );
}
