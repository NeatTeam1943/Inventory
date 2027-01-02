import { dateIn, TEMPLATE } from '../../practice/world';
import { tab } from '../targets';
import { when, type Chapter } from '../types';

// the whole site in a minute, before the chapters that go into detail (issue 109)
export const welcome = (can: (perm: string) => boolean): Chapter => ({
  id: 'welcome', name: 'מכירים את TeaMlay', about: 'סיור קצר: מה יש פה ואיפה',
  prepare: (call) => { call('copy_packing_list', { p_from: TEMPLATE, p_name: 'תחרות מחוזית', p_event_date: dateIn(10), p_return_date: dateIn(12) }); },
  steps: [
    { page: '/', title: 'ברוכים הבאים!', text: 'TeaMlay הוא המלאי של הסדנה: מה יש, כמה יש ואיפה זה. ההדרכה רצה על מלאי מומצא, אז אפשר ללחוץ בלי חשש: שום דבר לא נשמר ולא משתנה במלאי האמיתי.' },
    { at: tab('/'), title: 'חלקים', text: 'רשימת כל החלקים והכלים. מכאן מחפשים, ורואים כמה זמין ואיפה.' },
    { page: '/locations', at: tab('/locations'), title: 'מקומות', text: 'הארונות והמגירות, וגם הרובוטים, הפרויקטים והארגזים. נכנסים למקום ורואים מה יש בו.' },
    { page: '/away', at: tab('/away'), title: 'מחוץ למקום', text: 'מה שלקחו ועוד לא חזר למקום הקבוע שלו.' + (can('inventory.move') ? ' מכאן גם מחזירים.' : '') },
    { page: '/packing', at: tab('/packing'), title: 'צ׳קליסטים', text: 'רשימות אריזה לתחרויות וליציאות, כדי ששום דבר לא יישכח.' },
    ...when(can('users.approve') || can('users.edit_membership'), { page: '/people', at: tab('/people'), title: 'אנשים', text: 'מי בקבוצה, באיזה צוות ובאיזה תפקיד. כאן גם מאשרים מצטרפים חדשים.' }),
    ...when(can('inventory.manage') || can('users.grant_permissions'), { page: '/settings', at: tab('/settings'), title: 'הגדרות', text: 'ההגדרות של כל האתר: תבניות לחלקים חדשים, וב״מתקדם״ הרשאות וסוגי חלקים.' }),
    { page: '/', at: '.top .who', title: 'הכפתורים למעלה', text: 'סריקת תווית, משוב, ההדרכה הזאת, מצב כהה וההגדרות שלכם. בשלבים הבאים עושים את הדברים ממש, צעד אחר צעד.' },
  ],
});
