import { chapterOf, type Chapter } from '../../lib/guide';
import { InstallButton } from '../Install';
import { Modal } from '../ui';

export function ChapterList({ chapters, done, isNew, page, onPick, onClose }: {
  chapters: Chapter[]; done: string[];
  isNew: boolean;   // never closed the guide in this browser
  page: string;     // where it was opened
  onPick: (chapter: Chapter) => void; onClose: () => void;
}) {
  const next = chapters.find((c) => !done.includes(c.id));
  const count = chapters.filter((c) => done.includes(c.id)).length;
  const isFirstTime = isNew && !count;
  const here = isNew ? null : chapterOf(page);
  return (
    <Modal title={isFirstTime ? 'ברוכים הבאים ל-TeaMlay' : 'הדרכה'} onClose={onClose}>
      <p className="guide-intro">
        {!next ? 'סיימתם את כל ההדרכה. אפשר לחזור לכל שלב מתי שרוצים.'
          : count ? `סיימתם ${count} מתוך ${chapters.length} שלבים.`
          : 'כל שלב מראה תהליך שלם, צעד אחר צעד, על מלאי מומצא. לוחצים על מה שמואר, או על ״הבא״. שום דבר לא נשמר.'}
      </p>
      <ol className="guide-list">
        {chapters.map((c, i) => (
          <li key={c.id}>
            <ChapterRow chapter={c} number={i + 1} isDone={done.includes(c.id)} isHere={c.id === here} onClick={() => onPick(c)} />
          </li>
        ))}
      </ol>
      <div className="actions guide-actions">
        {next && <button className="primary" autoFocus onClick={() => onPick(next)}>{count ? `ממשיכים: ${next.name}` : 'מתחילים'}</button>}
        <button className={next ? 'link' : 'primary'} onClick={onClose}>{!next ? 'סיום' : count ? 'סגירה' : 'לא עכשיו'}</button>
        <InstallButton />
      </div>
      {isFirstTime && <p className="muted guide-later">אפשר לפתוח את ההדרכה שוב בכפתור סימן השאלה למעלה.</p>}
    </Modal>
  );
}

function ChapterRow({ chapter, number, isDone, isHere, onClick }: {
  chapter: Chapter; number: number; isDone: boolean; isHere: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className={'guide-row' + (isDone ? ' done' : '')} onClick={onClick}>
      <span className="guide-num" aria-hidden="true">{isDone ? '✓' : number}</span>
      <span className="guide-text">
        <strong>{chapter.name}</strong>
        <span className="muted">{chapter.about}</span>
      </span>
      {isHere && <span className="guide-here">על הדף הזה</span>}
      {isDone && <span className="sr-only">הושלם</span>}
    </button>
  );
}
