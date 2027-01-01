import { FIRST_NEW, PLACE } from '../../practice/world';
import { button, choose, click, field, mark, PRIMARY, type, withText } from '../targets';
import type { Chapter } from '../types';

const SAVE = withText('.page .actions .primary', 'שמירה');

export const build = (): Chapter => ({
  id: 'build', name: 'מוסיפים חלקים ומקומות', about: 'חלק חדש, ארון, מגירות ותוויות QR',
  isFor: (can) => can('inventory.edit_team') || can('inventory.edit_all'),
  steps: [
    { page: '/', at: mark('new-item'), press: true, title: 'חלק שעוד לא היה לנו', text: 'קודם מחפשים, כדי לא ליצור אותו פעמיים. אם הוא לא ברשימה, לוחצים ״חלק חדש״.' },
    { at: field('שם *'), acts: [type(field('שם *'), 'חיישן מרחק')], title: 'איך קוראים לו?', text: 'רק השם והסוג חובה. מק״ט, מחיר ומשקל אפשר להשלים אחר כך.' },
    { at: field('סוג חלק'), title: 'איזה סוג?', text: 'בסוג ״רק הזזה״ חברי הצוות לא משנים את הכמות, רק מזיזים. מתאים לכלים ולחלקים יקרים.' },
    { at: field('איפה הוא גר'), acts: [choose(field('איפה הוא גר'), 'ארון חשמל')], title: 'איפה הוא גר?', text: 'הבית הוא המקום הקבוע, זה שהחלק חוזר אליו. בוחרים ארון. אפשר גם להשלים אחר כך.' },
    { at: ['.place-photo'], acts: [click('.place-photo .mark')], title: 'באיזה מדף?', text: 'לוחצים על המדף בתמונה, או בוחרים אותו מהרשימה. לא חובה.' },
    { at: SAVE, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״. יש עוד חלקים להוסיף? ״שמירה וחלק חדש״ פותח מיד את הבא, עם אותו סוג ואותו בית.' },
    { page: `/item/${FIRST_NEW}`, at: mark('add'), title: 'החלק מוכן', text: 'עכשיו נכנסים לדף שלו ולוחצים ״הוספה״ כדי לרשום כמה יש. זה מוסבר בשלב ״שומרים על מלאי נכון״.' },
    { page: '/locations', at: mark('new-place'), press: true, title: 'מקום חדש', text: 'ארון, רובוט, פרויקט או ארגז. לוחצים ״מקום חדש״.' },
    { at: field('שם *'), acts: [type(field('שם *'), 'ארון צבעים')], title: 'שם וסוג', text: 'כותבים שם. ארון הוא ״אחסון קבוע״, ורובוט או פרויקט הם ״מיקום זמני״.' },
    { at: '.modal .photo-field', title: 'תמונה', text: 'כדאי לצלם את המקום. על התמונה מסמנים אחר כך את המדפים והמגירות.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: withText('.loc-card', 'ארון צבעים'), title: 'הארון ברשימה', text: 'מעכשיו אפשר לשים בו חלקים.' },
    { page: `/location/${PLACE.mechanic}`, at: mark('mark-areas'), press: true, title: 'מדפים ומגירות', text: 'בארון שיש לו תמונה לוחצים ״סימון אזורים על התמונה״.' },
    { at: '.area-split', acts: [type('.area-split label:nth-of-type(1) input', '3'), type('.area-split label:nth-of-type(2) input', '2')], press: button('חלוקת התמונה'), title: 'מחלקים בבת אחת', text: 'כותבים כמה שורות וכמה טורים, ולוחצים ״חלוקת התמונה״. אפשר גם לצייר ריבוע סביב כל מגירה.' },
    { at: '.modal .locimg', title: 'כל ריבוע הוא מגירה', text: 'לוחצים על ריבוע כדי להזיז אותו או לשנות גודל, ובטבלה לידו משנים לו שם.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: '.image-pane .locimg', title: 'הארון מחולק', text: 'לחיצה על מגירה בתמונה מראה רק מה שיש בה.' },
    { page: '/labels', at: '.labels-pick', acts: [click(withText('.labels-pick label', 'ארון חשמל'))], title: 'תוויות QR', text: 'מסמנים לאילו מקומות רוצים תווית.' },
    { at: mark('print'), title: 'מדפיסים ומדביקים', text: 'מי שסורק את התווית בטלפון מגיע ישר לדף של הארון, ולוקח משם.' },
  ],
});
