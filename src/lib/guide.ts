import { pathTo } from './places';
import type { ItemSummary, ItemType, Location, PackingList } from './types';

// The words and places of the site's guide (components/Tour.tsx draws it). It is divided into
// chapters, each about one thing people do, and everyone gets only the ones they may do.
// Steps point at the real pages, with a real part, place and list as the example.

/** What the examples are chosen from, and what this person may do. */
export interface GuideData {
  can: (perm: string) => boolean;
  items: ItemSummary[];
  itemTypes: ItemType[];
  locations: Location[];
  lists: PackingList[];
}
export interface Step {
  page: string;
  /** what to light up, the first one that is there; when none is (a cabinet was changed, say), the step is shown without it */
  at: string | string[];
  title: string;
  text: string;
}
export interface Chapter { id: string; name: string; about: string; steps: Step[] }

const tab = (page: string) => `.mainnav a[href="#${page}"]`;
const mark = (name: string) => `[data-tour="${name}"]`;

// Chosen again each time the guide opens, from what there is then: no part or place is fixed here.
// Without a fitting example its steps are left out.
function examples({ can, items, itemTypes, locations, lists }: GuideData) {
  const place = (id: number) => locations.find((l) => l.id === id);
  const stored = (r: ItemSummary) => r.stock_location_ids.map(place).find((l) => l?.active && l.kind === 'storage');
  const free = (r: ItemSummary) => itemTypes.find((t) => t.id === r.item_type_id)?.quantity_mode === 'free_edit';
  // the best example: one whose amount everyone may change, in a cabinet with a photo, some of it in use
  const score = (r: ItemSummary) => (free(r) ? 4 : 0) + (stored(r)?.has_image ? 2 : 0) + (Number(r.in_use) > 0 ? 1 : 0);
  const item = items.filter((r) => r.active && Number(r.available) > 0 && stored(r)).sort((a, b) => score(b) - score(a))[0];
  const inside = (l: Location) => locations.filter((x) => pathTo(locations, x.id).includes(l)).reduce((n, x) => n + Number(x.total_quantity), 0);
  return {
    item,
    mayAdd: item && (free(item) || can('inventory.edit_all')),
    cabinet: item && pathTo(locations, stored(item)!.id)[0],
    outside: locations.find((l) => l.active && l.kind === 'temporary' && !l.parent_id && !l.name.startsWith('השאלה: ') && inside(l) > 0),
    marked: locations.find((l) => l.active && l.kind === 'storage' && l.can_edit && l.has_image && !l.parent_id),
    list: lists.filter((l) => !l.is_template && l.kind === 'event' && l.item_count > 0)
      .sort((a, b) => Number(a.status === 'unpacked') - Number(b.status === 'unpacked'))[0],
  };
}

export function chapters(d: GuideData): Chapter[] {
  const { can } = d;
  const ex = examples(d);
  const pack = can('inventory.pack');
  const all: (Omit<Chapter, 'steps'> & { steps: (Step | false | null | undefined)[] })[] = [
    // the whole site in a minute, before the chapters that go into detail (issue 109)
    {
      id: 'welcome', name: 'מכירים את TeaMlay', about: 'סיור קצר: מה יש פה ואיפה',
      steps: [
        { page: '/', at: [], title: 'ברוכים הבאים!', text: 'TeaMlay הוא המלאי של הסדנה: מה יש, כמה יש ואיפה זה. לכל חלק יש מקום קבוע, והאתר זוכר איפה הוא נמצא עכשיו.' },
        { page: '/', at: tab('/'), title: 'חלקים', text: 'רשימת כל החלקים והכלים. מכאן מחפשים, ורואים כמה זמין ואיפה.' },
        { page: '/locations', at: tab('/locations'), title: 'מקומות', text: 'הארונות והמגירות, וגם הרובוטים, הפרויקטים והארגזים. נכנסים למקום ורואים מה יש בו.' },
        { page: '/away', at: tab('/away'), title: 'מחוץ למקום', text: 'מה שלקחו ועוד לא חזר למקום הקבוע שלו.' + (can('inventory.move') ? ' מכאן גם מחזירים.' : '') },
        { page: '/packing', at: tab('/packing'), title: 'צ׳קליסטים', text: 'רשימות אריזה לתחרויות וליציאות, כדי ששום דבר לא יישכח.' },
        (can('users.approve') || can('users.edit_membership')) && { page: '/people', at: tab('/people'), title: 'אנשים', text: 'מי בקבוצה, באיזה צוות ובאיזה תפקיד. כאן גם מאשרים מצטרפים חדשים.' },
        (can('inventory.manage') || can('users.grant_permissions')) && { page: '/admin', at: tab('/admin'), title: 'ניהול', text: 'ההגדרות של כל האתר, למשל הרשאות וסוגי חלקים.' },
        { page: '/', at: '.top .who', title: 'הכפתורים למעלה', text: 'סריקת תווית, משוב, ההדרכה הזאת, מצב כהה וההגדרות שלכם. זהו, אפשר להתחיל, או להמשיך לשלב הבא.' },
      ],
    },
    {
      id: 'find', name: 'מוצאים חלק', about: 'חיפוש, כמה יש ואיפה זה',
      steps: [
        { page: '/', at: '.toolbar .search', title: 'מחפשים', text: 'כותבים שם או מק״ט. מספיק חלק מהמילה.' },
        { page: '/', at: '.filters .multi', title: 'לא מצאתם?', text: 'ייתכן שהרשימה מציגה רק חלקים של צוות אחד. כאן בוחרים צוותים אחרים, או מנקים את הבחירה ורואים הכל.' },
        { page: '/', at: 'table.parts thead', title: 'כמה יש', text: '״זמין״ הוא מה שאפשר לקחת עכשיו. ״בשימוש״ הוא מה שכבר על רובוט, בפרויקט או בארגז.' },
        ex.item && { page: `/item/${ex.item.id}`, at: '.stock-row .stock-main', title: 'איפה זה עכשיו', text: 'לוחצים על חלק ברשימה ומגיעים לכאן. כל שורה היא מקום אחד: כמה יש בו ובאיזה מצב.' },
        ex.item && ex.cabinet?.has_image && { page: `/item/${ex.item.id}`, at: ['.page > .locimg .mark.active', '.page > .locimg'], title: 'איפה זה בארון', text: 'תמונה של המקום. אם סימנו עליה את המדף או המגירה, הם מודגשים.' },
      ],
    },
    {
      id: 'take', name: 'לוקחים ומחזירים', about: 'כדי שכולם ידעו איפה כל חלק',
      steps: can('inventory.move') ? [
        { page: '/', at: '.scan-link', title: 'סורקים ולוקחים', text: 'סורקים בטלפון את תווית ה-QR שעל הארון, ובוחרים כמה לוקחים ולאן.' },
        ex.cabinet && { page: `/location/${ex.cabinet.id}`, at: mark('take'), title: 'אפשר גם בלי לסרוק', text: 'נכנסים לארון דרך ״מקומות״ ולוחצים ״לקחת מכאן״. אפשר לקחת כמה חלקים בבת אחת.' },
        { page: '/away', at: tab('/away'), title: 'מה נמצא בחוץ', text: 'כל מה שלא נמצא במקום הקבוע שלו. מה שמאחר לחזור מופיע למעלה.' },
        { page: '/away', at: mark('return'), title: 'מחזירים', text: 'קודם שמים את החלק בארון, ואז לוחצים ״החזרה״. אם יש כמה יחידות, בוחרים כמה חזרו.' },
        ex.outside && { page: `/location/${ex.outside.id}`, at: mark('return-all'), title: 'מפרקים רובוט?', text: 'בדף של הרובוט או הפרויקט אפשר להחזיר בבת אחת את כל מה שיש בו, כל חלק למקום שלו.' },
      ] : [],
    },
    {
      id: 'keep', name: 'שומרים על מלאי נכון', about: 'חלק חדש, חלק שבור וספירה',
      steps: can('inventory.adjust') && ex.item ? [
        ex.mayAdd && { page: `/item/${ex.item.id}`, at: mark('add'), title: 'הגיעו עוד יחידות', text: 'בדף של החלק לוחצים ״הוספה״, וכותבים כמה ואיפה שמתם אותן.' },
        { page: `/item/${ex.item.id}`, at: mark('update'), title: 'משהו נשבר', text: 'לוחצים ״עדכון״ ואז ״משהו נשבר או תוקן״, וכותבים כמה יחידות ומה קרה. כך אף אחד לא יסמוך על חלק תקול.' },
        { page: `/item/${ex.item.id}`, at: mark('update'), title: 'המספר לא נכון', text: 'סופרים מה באמת יש. באותו כפתור בוחרים ״המספר לא נכון״ וכותבים כמה ספרתם.' },
        { page: `/item/${ex.item.id}`, at: 'table.log thead', title: 'מי לקח את זה?', text: 'ביומן רואים כל שינוי: מי, מתי, כמה, מאיפה ולאן.' },
      ] : [],
    },
    {
      id: 'pack', name: 'אורזים לתחרות', about: 'צ׳קליסטים והשאלות לקבוצות אחרות',
      steps: [
        { page: '/packing', at: tab('/packing'), title: 'צ׳קליסטים', text: 'רשימה לכל תחרות או יציאה: אילו ארגזים לוקחים, ומה נכנס לכל ארגז.' },
        pack && { page: '/packing', at: mark('new-list'), title: 'מתחילים רשימה', text: 'רשימה ריקה, או עותק מתבנית של מה שתמיד לוקחים. התבניות נמצאות בהמשך הדף.' },
        ex.list && { page: `/packing/${ex.list.id}`, at: '.checklist li', title: 'מסמנים מה נארז', text: 'סימון של חלק גם מעביר אותו במערכת מהארון לארגז, אז מסמנים רק מה שבאמת בפנים.' },
        ex.list && pack && { page: `/packing/${ex.list.id}`, at: mark('next-step'), title: 'אותה רשימה עד הסוף', text: 'אורזים, חוזרים הביתה ופורקים בסדנה. כל פעם שמסיימים, לוחצים כאן ועוברים הלאה.' },
        ex.list && { page: `/packing/${ex.list.id}`, at: mark('loans'), title: 'השאלנו לקבוצה אחרת', text: 'כאן רואים מה השאלנו ולמי, ומתחת מה לקחנו מאחרים. לפני שעוזבים האתר מזכיר מה עוד לא חזר.' },
      ],
    },
    {
      id: 'build', name: 'מוסיפים חלקים ומקומות', about: 'ארונות, מגירות ותוויות QR',
      steps: can('inventory.edit_team') || can('inventory.edit_all') ? [
        { page: '/', at: mark('new-item'), title: 'חלק חדש', text: 'כותבים שם וסוג ושומרים. אחרי השמירה בוחרים את הבית שלו, כלומר המקום הקבוע.' },
        { page: '/locations', at: mark('new-place'), title: 'מקום חדש', text: 'ארון, רובוט, פרויקט או ארגז. כדאי לצרף תמונה, כי עליה מסמנים את המדפים והמגירות.' },
        ex.marked && { page: `/location/${ex.marked.id}`, at: mark('mark-areas'), title: 'מדפים ומגירות', text: 'מסמנים אותם על התמונה של המקום. ארון מגירות אפשר לחלק למגירות שוות בבת אחת.' },
        { page: '/labels', at: mark('print'), title: 'תוויות QR', text: 'מסמנים מקומות ברשימה, מדפיסים ומדביקים. מכאן והלאה סריקה פותחת את המקום.' },
      ] : [],
    },
    {
      id: 'manage', name: 'אנשים וניהול', about: 'אישור בקשות, תפקידים והגדרות',
      steps: [
        can('users.approve') && { page: '/people', at: mark('requests'), title: 'בקשות הצטרפות', text: 'מי שנכנס בפעם הראשונה מחכה כאן לאישור. בוחרים צוות ותפקיד ומאשרים.' },
        can('users.edit_membership') && { page: '/people', at: mark('invite'), title: 'מוסיפים מראש', text: 'מוסיפים שם ומייל של Google, והאדם נכנס ישר, בלי לחכות לאישור.' },
        can('users.grant_permissions') && { page: '/admin', at: '.matrix thead', title: 'מי יכול לעשות מה', text: 'מסמנים אילו הרשאות יש לכל תפקיד. השינוי חל על כל מי שבתפקיד הזה.' },
        can('inventory.manage') && { page: '/admin', at: mark('states'), title: 'מצבים וסוגי חלקים', text: 'כאן קובעים אילו מצבים יש, למשל תקול, ואילו חלקים אפשר רק להזיז.' },
      ],
    },
    {
      id: 'site', name: 'האתר שלכם', about: 'משוב, מצב כהה והגדרות',
      steps: [
        { page: '/', at: '.top .feedback-btn', title: 'משהו לא עובד?', text: 'לוחצים על משוב, מסמנים על צילום המסך וכותבים מה קרה. אפשר לשלוח גם רעיונות.' },
        { page: '/', at: '.top .theme-toggle', title: 'Neat mode', text: 'מצב כהה בצבעי הקבוצה. אפשר לעבור הלוך וחזור מתי שרוצים.' },
        { page: '/', at: '.top button.avatar', title: 'ההגדרות שלי', text: 'הגדרות שהן רק שלכם, במכשיר הזה. מכאן גם יוצאים מהחשבון.' },
      ],
    },
  ];
  return all.map((c) => ({ ...c, steps: c.steps.filter((s): s is Step => !!s) })).filter((c) => c.steps.length > 0);
}

/** The chapter about the page someone is on, to offer it when they ask for help there. */
export function chapterOf(path: string): string {
  if (/^\/(item\/new|item\/\d+\/edit|labels|locations)/.test(path)) return 'build';
  if (path.startsWith('/item/')) return 'keep';
  if (/^\/(location|away|scan)/.test(path)) return 'take';
  if (path.startsWith('/packing')) return 'pack';
  if (/^\/(people|admin)/.test(path)) return 'manage';
  return 'find';
}
