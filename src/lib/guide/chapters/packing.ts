import { dateIn, FIRST_NEW, PLACE, TEMPLATE } from '../../practice/world';
import {
  boxHead, button, choose, click, field, inside, line, mark, PRIMARY, teamLine, tickOf, tickOfBox, type, withText,
} from '../targets';
import type { Chapter } from '../types';

// A checklist from beginning to end, in three chapters: packing, the event itself, and the way
// home. The later two start where the one before them ended.

const PACK = 'inventory.pack';
const allows = ['inventory.move', 'inventory.adjust', PACK];
const NAME = 'תחרות מחוזית';
const BATTERY = 'סוללה 12V', SPARK = 'SPARK MAX', CONNECTOR = 'מחבר אנדרסון', METER = 'מולטימטר', DRILL = 'מברגה', TIES = 'אזיקונים';
const ELECTRIC = 'טוט חשמל', TOOLS = 'טוט כלים';

export const pack = (): Chapter => ({
  id: 'pack', name: 'אורזים לתחרות', about: 'צ׳קליסט חדש, סימון, סיום אריזה ופתיחה מחדש', allows,
  steps: [
    { page: '/packing', at: mark('new-list'), by: PACK, title: 'צ׳קליסט לכל יציאה', text: 'אפשר להתחיל מרשימה ריקה. בדרך כלל נוח יותר להתחיל מתבנית: רשימה מוכנה של מה שתמיד לוקחים.' },
    { at: button('צ׳קליסט חדש מהתבנית'), press: true, by: PACK, title: 'מתחילים מתבנית', text: 'התבנית לא משתנה. נפתח ממנה עותק חדש לתחרות הזאת.' },
    { at: field('שם'), acts: [type(field('שם'), NAME), choose(field('מתי יוצאים'), dateIn(10)), choose(field('חוזרים לסדנה'), dateIn(12))], title: 'שם ותאריכים', text: 'כותבים לאן נוסעים, מתי יוצאים ומתי חוזרים.' },
    { at: PRIMARY, press: true, title: 'יוצרים', text: 'לוחצים ״יצירה״, והצ׳קליסט נפתח.' },
    { at: 'section.container', title: 'ארגזים, ובתוכם חלקים', text: 'לכל ארגז יש רשימה. בכל שורה כתוב כמה לוקחים, ומאיזה ארון.' },
    { at: button('+ פריט לארגז'), press: true, by: PACK, title: 'חסר משהו ברשימה?', text: 'מוסיפים אותו לארגז שהוא נכנס אליו.' },
    { at: '.modal .search', acts: [type('.modal .search', 'אזיק'), click(withText('.modal .pick-list li', TIES)), type(field('כמה'), '50')], title: 'איזה חלק, וכמה', text: 'כותבים כמה אותיות, בוחרים מהרשימה וכותבים כמות. הארגז כבר בחור.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״, והחלק מופיע בארגז.' },
    { at: line(BATTERY), press: tickOf(BATTERY), title: 'אורזים ומסמנים', text: 'שמים את הסוללות בטוט, ואז לוחצים על השורה.' },
    { at: line(BATTERY), title: 'החלק עבר לארגז', text: 'הסימון גם מעביר אותו במערכת מהארון לטוט, אז מסמנים רק מה שבאמת בפנים. טעיתם? לוחצים שוב, והוא חוזר לארון.' },
    { at: 'section.container', acts: [click(tickOf(SPARK)), click(tickOf(CONNECTOR)), click(tickOf(TIES))], title: 'ממשיכים עם השאר', text: 'מסמנים שורה אחר שורה, עד שהארגז מלא. כמה אנשים יכולים לסמן יחד, כל אחד מהטלפון שלו.' },
    { at: boxHead(ELECTRIC), press: tickOfBox(ELECTRIC), title: 'הארגז מוכן', text: 'כשהכל בפנים וסגרתם את הטוט, מסמנים גם את הארגז עצמו.' },
    { at: withText('section.container', TOOLS), acts: [click(tickOf(METER))], title: 'והארגז השני', text: 'המולטימטר בפנים. את המברגה שכחנו, ונראה מה האתר עושה.' },
    { at: mark('next-step'), press: true, by: PACK, title: 'סיימנו לארוז', text: 'לוחצים ״הכל ארוז לקראת היציאה״.' },
    { at: '.modal', title: 'רגע, חסר משהו', text: 'האתר מראה מה לא מסומן. אפשר לבטל ולהשלים. אם באמת לא לוקחים את זה, ממשיכים, ובדרך הביתה אף אחד לא יחפש אותו.' },
    { at: button('להמשיך בכל זאת'), press: true, title: 'ממשיכים בלי המברגה', text: 'לוחצים ״להמשיך בכל זאת״.' },
    { at: withText('section.container', TOOLS), title: 'הרשימה ננעלה', text: 'ליד המברגה כתוב ״לא נלקח״, ואי אפשר לשנות סימונים. כך כולם רואים מה באמת בארגזים.' },
    { at: button('פתיחה מחדש'), press: true, by: PACK, title: 'נזכרנו במברגה!', text: 'עוד לא יצאתם? לוחצים ״פתיחה מחדש״, והרשימה שוב נפתחת. מה שסימנתם נשאר מסומן.' },
    { at: line(DRILL), press: tickOf(DRILL), title: 'משלימים', text: 'שמים את המברגה בטוט ומסמנים אותה.' },
    { at: boxHead(TOOLS), press: tickOfBox(TOOLS), title: 'מסמנים את הארגז', text: 'עכשיו גם הטוט הזה מלא.' },
    { at: mark('next-step'), press: true, by: PACK, title: 'סוגרים שוב', text: 'הפעם הכל מסומן, אז האתר רק שואל אם בטוחים, ומאשרים.' },
    { at: '.page-head .chips', title: 'ארוז ומוכן', text: 'כאן רואים שהכל ארוז, ומתי סגרו את הרשימה. בתחרות ממשיכים עם אותו צ׳קליסט, ועל זה השלב הבא.' },
  ],
});

type Call = Parameters<NonNullable<Chapter['prepare']>>[0];
const LIST = `/packing/${FIRST_NEW}`;

/** The list of the first chapter, when all of it is packed and closed. */
function packed(call: Call) {
  const list = call('copy_packing_list', { p_from: TEMPLATE, p_name: NAME, p_event_date: dateIn(0), p_return_date: dateIn(2) }) as number;
  const lines = 5;   // of the template; they are numbered right after the list
  for (let i = 1; i <= lines; i++) call('set_packing_check', { p_id: list + i, p_checked: true });
  for (const box of [PLACE.boxElectric, PLACE.boxTools]) call('set_container_check', { p_list: list, p_location: box, p_checked: true });
  call('set_packing_status', { p_list: list, p_status: 'packed_out' });
}

export const event = (): Chapter => ({
  id: 'event', name: 'בתחרות: השאלות', about: 'משאילים לקבוצה אחרת, לוקחים ממנה ומחזירים', allows,
  prepare: packed,
  steps: [
    { page: LIST, at: '.page-head', title: 'הגענו לתחרות', text: 'הכל ארוז, והצ׳קליסט נעול. באותו דף רושמים גם מה השאלנו ומה לקחנו מאחרים.' },
    { at: line(BATTERY), press: inside('.checklist li', BATTERY, 'button'), by: PACK, title: 'קבוצה ביקשה סוללה', text: 'לוחצים ״השאלה״ ליד החלק.' },
    { at: field('לאיזו קבוצה'), acts: [type(field('לאיזו קבוצה'), '3339')], title: 'למי, וכמה', text: 'כותבים את מספר הקבוצה וכמה נתנו. אם רוצים, גם הערה, למשל למי לפנות.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: teamLine(BATTERY), title: 'השורה התחלקה', text: 'למעלה 3 סוללות שאצלנו, וכאן אחת שמושאלת לקבוצה 3339. אותה השאלה מופיעה גם למטה, ב״השאלות לקבוצות אחרות״.' },
    { at: teamLine(BATTERY), press: inside('.checklist li.with-team', BATTERY, 'button'), title: 'הסוללה חזרה', text: 'לוחצים ״הוחזר״.' },
    { at: line(BATTERY), title: 'שוב 4 סוללות', text: 'הסוללה חזרה לשורה שלה, ובמערכת היא שוב בארגז.' },
    { at: button('+ לקחנו'), press: true, by: PACK, title: 'ומה אם אנחנו לקחנו?', text: 'לקחנו משהו מקבוצה אחרת? לוחצים ״לקחנו״.' },
    { at: field('מה לקחנו'), acts: [type(field('מה לקחנו'), 'מטען סוללות'), type(field('מאיזו קבוצה'), '5990')], title: 'מה, וממי', text: 'אפשר לכתוב כל דבר, גם מה שאין לנו במלאי.' },
    { at: PRIMARY, press: true, title: 'שומרים', text: 'לוחצים ״שמירה״.' },
    { at: withText('tr', 'מטען סוללות'), title: 'רשום אצלנו עד שמחזירים', text: 'זה לא נספר במלאי שלנו. זו רק תזכורת, כדי שלא ניסע הביתה עם ציוד של אחרים.' },
    { at: mark('next-step'), press: true, by: PACK, title: 'התחרות נגמרה', text: 'כשמתחילים לארוז הביתה לוחצים ״איפוס הצ׳קליסט לאריזה הביתה״, ומאשרים.' },
    { at: '.leaving', title: 'תזכורת לפני שעוזבים', text: 'האתר מזכיר מה עוד לא חזר אלינו, ומה צריך להחזיר לאחרים.' },
    { at: withText('tr', 'מטען סוללות'), press: inside('tr', 'מטען סוללות', 'button'), title: 'מחזירים את המטען', text: 'החזרנו אותו, אז לוחצים ״החזרנו״.' },
    { at: withText('tr', 'מטען סוללות'), title: 'הכל סגור', text: 'ההחזרה נרשמה עם השעה, והתזכורת נעלמה. עכשיו אורזים הביתה, ועל זה השלב הבא.' },
  ],
});

export const home = (): Chapter => ({
  id: 'home', name: 'חוזרים הביתה ופורקים', about: 'אריזה חזרה, חלק שאבד, פריקה בסדנה וארכיון', allows,
  prepare: (call) => { packed(call); call('set_packing_status', { p_list: FIRST_NEW, p_status: 'packing_home' }); },
  steps: [
    { page: LIST, at: '.page-head', title: 'אותו צ׳קליסט, מההתחלה', text: 'אחרי האיפוס כל הסימונים ריקים. מסמנים שוב כל חלק שנכנס לארגז בדרך הביתה.' },
    { at: line(BATTERY), press: tickOf(BATTERY), title: 'אורזים ומסמנים', text: 'הסוללות בטוט, אז לוחצים על השורה.' },
    { at: 'section.container', acts: [click(tickOf(SPARK)), click(tickOf(METER)), click(tickOf(DRILL))], title: 'ממשיכים עם השאר', text: 'סימנו הכל חוץ מהמחברים: לקחנו 10, ומצאנו רק 8.' },
    { at: button('+ איבדנו חלק'), press: true, by: 'inventory.adjust', title: 'שני מחברים אבדו', text: 'לוחצים ״איבדנו חלק״.' },
    { at: '.modal .search', acts: [type('.modal .search', 'אנדר'), click(withText('.modal .pick-list li', CONNECTOR)), type(field('כמה'), '2'), type(field('מה קרה'), 'נשארו בפיט')], title: 'מה אבד', text: 'בוחרים מתוך מה שיצא איתנו, וכותבים כמה ומה קרה.' },
    { at: PRIMARY, press: true, title: 'מסמנים', text: 'לוחצים ״סימון שאבד״.' },
    { at: teamLine(CONNECTOR), title: 'השורה התחלקה', text: '8 מחברים עוד מחכים לסימון, ו-2 רשומים כאבודים וירדו מהמלאי. אם יימצאו, לוחצים ״נמצא״ בסוף הדף והם חוזרים.' },
    { at: line(CONNECTOR), press: tickOf(CONNECTOR), title: 'מסמנים את מה שיש', text: '8 המחברים בפנים, אז גם השורה הזאת מסומנת.' },
    { at: mark('next-step'), acts: [click(tickOfBox(ELECTRIC)), click(tickOfBox(TOOLS))], press: true, by: PACK, title: 'סוגרים לנסיעה', text: 'מסמנים את שני הארגזים, ולוחצים ״הכל ארוז לקראת חזרה לסדנה״.' },
    { at: button('פריקה בסדנה עם צ׳קליסט'), press: true, by: PACK, title: 'הגענו לסדנה', text: 'פורקים עם צ׳קליסט, כדי שכל חלק יחזור לארון שלו. ״להחזיר הכל בבת אחת״ מתאים רק כשכבר סידרתם הכל.' },
    { at: line(BATTERY), press: tickOf(BATTERY), title: 'מחזירים לארון', text: 'בכל שורה כתוב לאן החלק חוזר. שמים אותו שם, ואז מסמנים.' },
    { at: line(BATTERY), title: 'החלק בבית', text: 'הסימון העביר את הסוללות במערכת מהטוט לארון. הן שוב ״זמינות״ לכולם.' },
    { at: mark('next-step'), acts: [SPARK, CONNECTOR, METER, DRILL].map((name) => click(tickOf(name))).concat(click(tickOfBox(ELECTRIC)), click(tickOfBox(TOOLS))), press: true, by: PACK, title: 'סיימנו לפרוק', text: 'כשהארגזים ריקים והכל מסומן, לוחצים ״הכל פרוק בסדנה״.' },
    { at: '.page-head .chips', title: 'הסתיים', text: 'כל החלקים רשומים שוב בארונות, חוץ מה-2 שאבדו.' },
    { page: '/packing', at: '.archive summary', press: true, title: 'לאן הרשימה נעלמה?', text: 'רשימה שהסתיימה עוברת לבד לארכיון, בסוף הדף. לוחצים עליו.' },
    { at: '.archive', title: 'הכל נשמר', text: 'אפשר לפתוח רשימה ישנה ולראות מה לקחנו, מה השאלנו ומה אבד.' },
  ],
});
