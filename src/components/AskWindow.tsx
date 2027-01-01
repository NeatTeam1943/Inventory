import { useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { answer, useQuestion, type Question } from '../lib/ask';
import { useKeys } from '../lib/useKeys';
import { Modal } from './ui';

const no = () => answer(false);

/** Shows what lib/ask asks. Leaving the page is a "no". */
export function AskWindow() {
  const question = useQuestion();
  const { pathname } = useLocation();
  useEffect(() => no, [pathname]);
  return question && <Asking question={question} />;
}

function Asking({ question: { title, note, yes, danger } }: { question: Question }) {
  const first = useRef<HTMLButtonElement>(null);
  useKeys(useCallback((key: string) => { if (key === 'Escape') no(); }, []));
  useEffect(() => {   // from the button that asked, and back to it
    const before = document.activeElement as HTMLElement | null;
    first.current?.focus();
    return () => before?.focus();
  }, []);
  return (
    <Modal title={title} onClose={no}>
      {note && <p className="ask-note">{note}</p>}
      <div className="actions">
        <button ref={danger ? undefined : first} className={danger ? 'danger' : 'primary'} onClick={() => answer(true)}>{yes}</button>
        <button ref={danger ? first : undefined} onClick={no}>חזרה</button>
      </div>
    </Modal>
  );
}
