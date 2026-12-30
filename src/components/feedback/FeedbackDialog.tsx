import { useState } from 'react';
import { api } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { Check, ErrorBox, Field, Modal } from '../ui';
import { useDrawing } from './useDrawing';

export function FeedbackDialog({ shot, onClose }: { shot: HTMLCanvasElement | null; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [withShot, setWithShot] = useState(Boolean(shot));
  const [sent, setSent] = useState<number | null>(null);
  const drawing = useDrawing(shot, withShot);
  const { busy, error, run } = useAction();

  const send = () => run(async () => {
    setSent(await api.sendFeedback(title.trim(), body.trim() || null, window.location.hash || '#/', withShot ? drawing.picture() : null));
  });

  if (sent != null) return <Thanks id={sent} onClose={onClose} />;
  return (
    <Modal title="משוב / דיווח על בעיה" onClose={onClose} isFeedback>
      <Field label="כותרת *"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="מה קרה? למשל: הכפתור הזזה לא עובד" maxLength={120} autoFocus /></Field>
      <Field label="פרטים"><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="מה עשית, מה ציפית שיקרה, ומה קרה בפועל" maxLength={5000} /></Field>
      {shot ? (
        <>
          <Check checked={withShot} onChange={setWithShot}>לצרף צילום מסך</Check>
          {withShot && (
            <div className="shot">
              <canvas {...drawing.canvasProps} />
              <div className="inline">
                <small className="muted">מציירים על התמונה כדי לסמן איפה הבעיה.</small>
                {drawing.hasLines && <>
                  <button type="button" className="link" onClick={drawing.undo}>ביטול קו</button>
                  <button type="button" className="link" onClick={drawing.clear}>ניקוי</button>
                </>}
              </div>
            </div>
          )}
        </>
      ) : <p className="muted">לא הצלחנו לצלם את המסך. אפשר לשלוח גם בלי.</p>}
      <ErrorBox error={error} />
      <div className="actions">
        <button className="primary" disabled={busy || !title.trim()} onClick={send}>{busy ? 'שולח…' : 'שליחה'}</button>
        <button onClick={onClose}>ביטול</button>
        {!title.trim() && <small className="muted">כדי לשלוח צריך לכתוב כותרת.</small>}
      </div>
    </Modal>
  );
}

function Thanks({ id, onClose }: { id: number; onClose: () => void }) {
  return (
    <Modal title="תודה!" onClose={onClose} isFeedback>
      <p>המשוב נשלח (#{id}). תוך כמה דקות הוא יופיע כ-issue בפרויקט ב-GitHub, עם השם שלך והתמונה.</p>
      <div className="actions"><button className="primary" onClick={onClose}>סגירה</button></div>
    </Modal>
  );
}
