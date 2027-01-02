import { inside, mark, type, withText } from '../targets';
import { when, type Chapter } from '../types';

const NEW = '.card input[placeholder="שם מלא"]', MAIL = '.card input[placeholder="מייל Google"]';
/** His row in the list. The names there are in fields, so it is found by his address. */
const IDO = withText('table.people tbody tr', 'ido@example.com');

export const manage = (can: (perm: string) => boolean): Chapter => ({
  id: 'manage', name: 'אנשים והגדרות', about: 'אישור בקשות, תפקידים והרשאות',
  isFor: () => ['users.approve', 'users.edit_membership', 'users.grant_permissions', 'inventory.manage'].some(can),
  steps: [
    ...when(can('users.approve'),
      { page: '/people', at: withText('.card', 'עידו'), title: 'בקשת הצטרפות', text: 'מי שנכנס בפעם הראשונה מחכה כאן. בודקים שהצוות נכון ובוחרים תפקיד.' },
      { at: withText('.card .primary', 'אישור'), press: true, title: 'מאשרים', text: 'לוחצים ״אישור״. ״דחייה״ היא למי שלא מהקבוצה.' },
      { at: IDO, title: 'עידו בפנים', text: 'הוא ברשימה, ויכול להשתמש באתר מיד. כאן גם משנים צוות ותפקיד, ולוחצים ״שמירה״ בשורה.' },
    ),
    ...when(can('users.edit_membership'),
      { page: '/people', at: mark('invite'), press: true, title: 'מוסיפים מראש', text: 'יודעים מי מצטרף? לוחצים ״הוספת אדם מראש״.' },
      { at: '.card:has(input[placeholder="שם מלא"])', acts: [type(NEW, 'מאיה לדוגמה'), type(MAIL, 'maya@example.com')], title: 'שם ומייל', text: 'כותבים את המייל של חשבון Google, ובוחרים צוות ותפקיד.' },
      { at: withText('.card .primary', 'הוספה'), press: true, title: 'מוסיפים', text: 'כשמאיה תיכנס עם המייל הזה, היא לא תצטרך לחכות לאישור.' },
    ),
    ...when(can('users.grant_permissions'),
      { page: '/settings/advanced', at: '.matrix', title: 'מי יכול לעשות מה', text: 'כל שורה היא הרשאה, וכל עמודה היא תפקיד.' },
      { at: inside('.matrix tbody tr', 'רשימות אריזה', 'td:nth-child(2)'), press: inside('.matrix tbody tr', 'רשימות אריזה', 'input'), title: 'נותנים הרשאה', text: 'כאן מסמנים ״רשימות אריזה״ לחברי הצוות, ומעכשיו כולם יוכלו לערוך צ׳קליסטים ולהשאיל.' },
      { at: inside('.matrix tbody tr', 'רשימות אריזה', 'td:nth-child(2)'), title: 'נשמר מיד', text: 'השינוי חל על כל מי שבתפקיד הזה. לוחצים שוב כדי לבטל.' },
    ),
    ...when(can('inventory.manage'),
      { page: '/settings/advanced', at: mark('states'), title: 'מצבים וסוגי חלקים', text: 'כאן קובעים אילו מצבים יש, למשל תקול, ואילו חלקים אפשר רק להזיז.' },
    ),
  ],
});
