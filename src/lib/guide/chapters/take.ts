import { ITEM, PLACE } from '../../practice/world';
import { button, choose, click, field, inside, mark, PRIMARY, tab, type, withText } from '../targets';
import type { Chapter } from '../types';

const SPARK = 'SPARK MAX';
const more = `[aria-label="עוד בקר SPARK MAX"]`;

export const take = (): Chapter => ({
  id: 'take', name: 'לוקחים ומחזירים', about: 'כל הדרך: מהארון לרובוט ובחזרה',
  isFor: (can) => can('inventory.move'),
  steps: [
    { page: '/', at: '.scan-link', title: 'סורקים את הארון', text: 'לפני שלוקחים חלק, סורקים בטלפון את תווית ה-QR שעל הארון. בלי תווית נכנסים לארון דרך ״מקומות״.' },
    { page: `/location/${PLACE.electric}`, at: mark('take'), press: true, title: 'לוקחים', text: 'הגענו לדף של הארון. לוחצים ״לקחת מכאן״.' },
    { at: '.modal select', acts: [choose('.modal select', 'רובוט 2026')], title: 'לאן?', text: 'בוחרים לאיזה פרויקט או רובוט לוקחים. בפעם הבאה האתר זוכר את הבחירה.' },
    { at: withText('.take-list li', SPARK), acts: [click(more), click(more)], title: 'כמה?', text: 'לוחצים + ליד כל חלק שלוקחים. אפשר לקחת כמה חלקים שונים בבת אחת.' },
    { at: button('העברה'), press: true, title: 'מאשרים', text: 'לוחצים ״העברה״, ורק אז זה נרשם.' },
    { at: withText('.list-pane tr', SPARK), title: 'המספר ירד', text: 'היו בארון 6 בקרים, ועכשיו 4. ביומן של החלק נרשם מי לקח, מתי ולאן.' },
    { at: tab('/away'), press: true, title: 'איפה מה שלקחנו?', text: 'לוחצים על ״מחוץ למקום״.' },
    { at: 'table.parts', title: 'כל מה שבחוץ', text: 'ליד כל חלק כתוב איפה הוא ולאן הוא שייך. מה שהיה צריך כבר לחזור מופיע למעלה, בצבע.' },
    { at: inside('tbody tr', SPARK, 'button'), press: true, title: 'מחזירים', text: 'קודם שמים את החלק בארון באמת, ואז לוחצים ״החזרה״.' },
    { at: field('כמה להחזיר'), acts: [type(field('כמה להחזיר'), '1')], title: 'כמה חזרו?', text: 'לא חייבים להחזיר הכל. כאן אחד חזר, והשני נשאר על הרובוט.' },
    { at: PRIMARY, press: true, title: 'מאשרים', text: 'לוחצים ״החזרה״. חלק שיש ממנו רק יחידה אחת חוזר מיד, בלי השאלה הזאת.' },
    { at: withText('tbody tr', SPARK), title: 'נשאר אחד בחוץ', text: 'השורה מתעדכנת, ובארון יש שוב בקר אחד יותר.' },
    { page: `/location/${PLACE.robot}`, at: mark('return-all'), press: true, title: 'מפרקים רובוט?', text: 'בדף של הרובוט מחזירים בבת אחת את כל מה שעליו. האתר שואל אם בטוחים, ומאשרים. ״החזרה עם צ׳קליסט״ עושה אותו דבר, עם סימון של כל חלק.' },
    { at: '.list-pane', title: 'הרובוט ריק', text: 'כל חלק נרשם במקום הקבוע שלו.' },
    { page: `/item/${ITEM.spark}`, at: '.stock-list', title: 'והארון שוב מלא', text: 'בדף של החלק רואים שכל 6 הבקרים בבית.' },
  ],
});
