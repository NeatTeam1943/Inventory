import { type } from '../targets';
import type { Chapter } from '../types';

const WINDOW = '.modal-bg.over .modal';

export const site = (): Chapter => ({
  id: 'site', name: 'האתר שלכם', about: 'משוב, מצב כהה והגדרות',
  steps: [
    { page: '/', at: '.top .feedback-btn', press: true, title: 'משהו לא עובד?', text: 'בכל דף אפשר לשלוח משוב, וגם רעיונות. לוחצים כאן, והאתר מצלם את המסך.' },
    { at: `${WINDOW} .field input`, acts: [type(`${WINDOW} .field input`, 'הכפתור הזזה לא עובד')], title: 'מה קרה?', text: 'כותרת קצרה, ואם צריך גם פרטים.' },
    { at: [`${WINDOW} .shot canvas`, WINDOW], title: 'מסמנים איפה', text: 'מציירים עם האצבע או העכבר על הצילום, סביב מה שלא עובד.' },
    { at: `${WINDOW} .actions .primary`, press: `${WINDOW} .modal-head .icon[aria-label="סגירה"]`, title: 'שולחים', text: 'לוחצים ״שליחה״, וזה מגיע למי שמטפל באתר. בהדגמה לא נשלח כלום.' },
    { at: '.top .theme-toggle', press: true, title: 'Neat mode', text: 'מצב כהה בצבעי הקבוצה. לוחצים ורואים.' },
    { at: '.top .theme-toggle', press: true, title: 'ככה זה נראה', text: 'לוחצים שוב וחוזרים. האתר זוכר מה בחרתם.' },
    { at: '.top button.avatar', press: true, title: 'ההגדרות שלי', text: 'לוחצים על ראשי התיבות של השם.' },
    { at: '.modal', title: 'רק אצלכם', text: 'הגדרות שחלות רק עליכם, במכשיר הזה. מכאן גם יוצאים מהחשבון. את ההדרכה פותחים שוב בסימן השאלה למעלה.' },
  ],
});
