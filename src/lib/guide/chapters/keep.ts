import { ITEM } from '../../practice/world';
import { choose, field, mark, PRIMARY, type, withText } from '../targets';
import type { Chapter } from '../types';

const option = (name: string) => withText('.modal .guide-row', name);

export const keep = (): Chapter => ({
  id: 'keep', name: 'שומרים על מלאי נכון', about: 'חלק חדש, חלק שבור וספירה',
  isFor: (can) => can('inventory.adjust'),
  steps: [
    { page: `/item/${ITEM.connector}`, at: mark('add'), press: true, title: 'הגיעו עוד יחידות', text: 'בדף של החלק לוחצים ״הוספה״.' },
    { at: field('כמות'), acts: [type(field('כמות'), '10')], title: 'כמה הגיעו?', text: 'כותבים כמה יחידות הגיעו.' },
    { at: field('איפה זה עכשיו'), title: 'איפה שמתם אותן?', text: 'המקום הקבוע של החלק כבר בחור. אם שמתם במקום אחר, בוחרים אותו.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״הוספה״.' },
    { at: '.stock-row', title: 'הכמות עלתה', text: 'היו 24 מחברים, ועכשיו 34.' },
    { at: mark('update'), press: true, title: 'משהו נשבר', text: 'לוחצים ״עדכון״ בשורה של המקום שבו זה קרה.' },
    { at: option('משהו נשבר או תוקן'), press: true, title: 'בוחרים מה קרה', text: 'כל האפשרויות נמצאות כאן. בוחרים ״משהו נשבר או תוקן״.' },
    { at: field('כמה יחידות'), acts: [type(field('כמה יחידות'), '2')], title: 'כמה נשברו?', text: 'רק מה שנשבר. השאר נשארים תקינים.' },
    { at: field('מצב חדש'), acts: [choose(field('מצב חדש'), 'תקול'), type(field('הערה'), 'הפלסטיק נסדק')], title: 'מה המצב שלהן?', text: 'בוחרים מצב, וכותבים בקצרה מה קרה.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: '.stock-list', title: 'התקולים בשורה נפרדת', text: 'הם כבר לא נספרים כ״זמין״, אז אף אחד לא יסמוך עליהם. כשמתקנים, עושים אותו דבר ובוחרים ״תקין״.' },
    { at: mark('update'), press: true, title: 'המספר לא נכון?', text: 'ספרתם, ויש פחות ממה שכתוב. שוב לוחצים ״עדכון״.' },
    { at: option('המספר לא נכון'), press: true, title: 'בוחרים מה קרה', text: 'הפעם בוחרים ״המספר לא נכון״.' },
    { at: field('כמה ספרת'), acts: [type(field('כמה ספרת'), '30')], title: 'כמה יש באמת?', text: 'כותבים את המספר שספרתם, לא את ההפרש.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: ['table.log'], title: 'הכל נרשם ביומן', text: 'רואים כל שינוי: מי, מתי, כמה, מאיפה ולאן. אם משהו נראה מוזר, כאן מבינים מה קרה.' },
  ],
});
