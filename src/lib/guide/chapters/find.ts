import { type, withText } from '../targets';
import type { Chapter } from '../types';

export const find = (): Chapter => ({
  id: 'find', name: 'מוצאים חלק', about: 'חיפוש, כמה יש ואיפה זה',
  steps: [
    { page: '/', at: '.toolbar .search', acts: [type('.toolbar .search', 'סולל')], title: 'מחפשים', text: 'כותבים שם או מק״ט. מספיק חלק מהמילה, והרשימה מתקצרת תוך כדי כתיבה.' },
    { at: '.filters .multi-toggle', press: true, title: 'לא מצאתם?', text: 'ייתכן שהרשימה מציגה רק חלקים של הצוות שלכם. לוחצים כאן.' },
    { at: '.multi-list', press: '.multi-toggle', title: 'בוחרים צוותים', text: 'מסמנים את הצוותים שרוצים לראות. בלי שום סימון רואים את החלקים של כולם.' },
    { at: 'table.parts', title: 'כמה יש', text: '״זמין״ הוא מה שאפשר לקחת עכשיו מהארון. ״בשימוש״ הוא מה שכבר על רובוט, בפרויקט או בארגז.' },
    { at: withText('table.parts td a', 'סוללה'), press: true, title: 'פותחים את החלק', text: 'לוחצים על השם של החלק.' },
    { at: '.stock-list', title: 'איפה זה עכשיו', text: 'כל שורה היא מקום אחד: כמה יש בו ובאיזה מצב. כאן 6 סוללות בארון, ואחת על הרובוט. ליד מה שבחוץ כתוב לאן הוא שייך.' },
    { at: '.stock-row .stock-main', press: true, title: 'איפה זה בארון?', text: 'לוחצים על השורה, והדף גולל לתמונה של המקום.' },
    { at: '.page > .locimg', title: 'המדף מסומן', text: 'כך יודעים בדיוק איזה מדף או מגירה לפתוח.' },
    { at: withText('.page .muted a', 'כל מה שיש'), press: true, title: 'מה עוד יש שם?', text: 'מכאן עוברים לדף של הארון.' },
    { at: ['.list-pane table', '.list-pane'], title: 'הדף של המקום', text: 'כל מה שנמצא במקום עכשיו. לאותו דף מגיעים גם כשסורקים את תווית ה-QR שעל הארון.' },
  ],
});
