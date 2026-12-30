import { useRef, type ReactNode } from 'react';
import { askForFeedback, keepFocus } from '../../lib/feedbackEvent';
import { Icon } from '../brand/Icon';

export function Modal({ title, onClose, children, isFeedback, wide }: {
  title: string; onClose: () => void; children: ReactNode; isFeedback?: boolean; wide?: boolean;
}) {
  const downOnBg = useRef(false);
  return (
    <div className={isFeedback ? 'modal-bg over' : 'modal-bg'}
      // close only on a click that starts and ends on the dark background, not when a drag
      // (drawing, marking, selecting text) that started inside the window ends outside it
      onPointerDown={(e) => { downOnBg.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (downOnBg.current && e.target === e.currentTarget) onClose(); downOnBg.current = false; }}>
      <div className={wide ? 'modal wide' : 'modal'} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <div className="modal-tools">
            {!isFeedback && (
              <button className="icon-btn" data-no-shot onMouseDown={keepFocus} onClick={askForFeedback}
                title="משוב / דיווח על בעיה בחלון הזה" aria-label="משוב"><Icon name="feedback" size={17} /></button>
            )}
            <button className="icon" onClick={onClose} aria-label="סגירה">✕</button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
