# TeaMlay · טימלאי

Teamlay = team + מלאי. המלאי של Neat Team 1943 (וגם FTC 17056).

מערכת המלאי של הסדנה: מה יש, כמה, איפה זה גר, איפה זה עכשיו, ואריזה לתחרויות וליציאות אחרות.
אתר סטטי ב-GitHub Pages (https://neatteam1943.github.io/Inventory/), הנתונים ב-Supabase. הריפו: NeatTeam1943/Inventory.

## איך זה בנוי

- **Supabase**: פרויקט `teamlay`. המלאי עצמאי: יש לו משתמשים, צוותים והרשאות משלו, ולא משתמש ב-NeatSystem.
  (הפרויקט מכיל גם את NeatSystem, שהמלאי לא נוגע בו.) שתי סכימות:
  - `inventory`: הטבלאות. סגורות לגמרי ללקוח.
  - `inventory_api`: מה שהאתר קורא. כל שינוי עובר דרך פונקציה שבודקת הרשאה ורושמת ביומן.
- **האתר**: Vite + React + TypeScript, בעברית, מתאים לטלפון ולמחשב.

### הרעיון המרכזי: בית ומיקום נוכחי

כל שורת מלאי היא חלק × מצב × **בית** × **מיקום נוכחי**.
הבית הוא הארון שהחלק שייך אליו. המיקום הנוכחי הוא איפה הוא באמת עכשיו (רובוט, טוט לתחרות).
כשהם שונים, החלק "מחוץ למקום", עם תאריך חזרה. "החזרה למקום" מחזירה אותו לבית שלו.

### הרשאות (הגדרות → מתקדם → הרשאות לפי תפקיד; אפשר לשנות באתר)

| הרשאה | מה | ברירת מחדל |
|---|---|---|
| `inventory.move` | הזזה, החזרה למקום, סימון באריזה | כולם |
| `inventory.adjust` | הוספה/הורדה, מצב, ספירה | כולם |
| `inventory.edit_team` | חלקים ומקומות של הצוות שלי | רש"צ, קפטן |
| `inventory.edit_all` | כל החלקים והמקומות | מנטור, מנהל |
| `inventory.pack` | רשימות אריזה, השאלות, "הכל ארוז" | רש"צ, קפטן, מנטור, מנהל |
| `inventory.manage` | מצבים, סוגי חלקים, מחיקות | מנטור, מנהל |
| `users.approve` | אישור בקשות הצטרפות | מנטור, מנהל |
| `users.edit_membership` | צוות, תפקיד, ארכיון, הוספה מראש, צוותים | מנטור, מנהל |
| `users.grant_permissions` | עריכת טבלת ההרשאות, הוספת מנטורים | מנהל |

תפקידים: חבר/ת צוות, רש"צ, קפטן/ית, מנטור/ית, ועוד סימון "מנהל/ת" לכל אחד.
מי שנכנס בפעם הראשונה ממלא בקשה, ומנטור מאשר בדף "אנשים". מי שנוסף מראש עם מייל נכנס ישר.
המשתמשים הקיימים הועתקו מ-NeatSystem פעם אחת (0003), עם אותו צוות ותפקיד.

לסוגי חלק "רק הזזה" (כלים, חלקים קבועים) חברי צוות לא משנים כמות, רק מזיזים.

## הרצה מקומית

```bash
npm install
cp .env.production .env.local   # אותם ערכים ציבוריים לפיתוח
npm run dev
npm run test:db              # המיגרציות + 110 בדיקות על Postgres מקומי (16+, לא כ-root)
```

## הקמה (פעם אחת)

1. **Supabase** (`teamlay`):
   1. המיגרציות ב-`supabase/migrations/` כבר הורצו. מותר להריץ שוב, לפי הסדר.
   2. Settings → API → Exposed schemas: להוסיף `inventory_api`.
   3. Authentication → URL Configuration → Redirect URLs: להוסיף `https://neatteam1943.github.io/Inventory/` (ולפיתוח `http://localhost:5173/`).
2. **GitHub** (הריפו הזה):
   1. Settings → Pages → Source: GitHub Actions.
   2. אין צורך ב-Secrets: הכתובת והמפתח הציבורי (publishable) נמצאים ב-`.env.production`. הם ציבוריים בכל מקרה, וההגנה היא ה-RLS והפונקציות בשרת.

## מבנה

```
supabase/migrations/0001_people.sql      משתמשים, צוותים, הרשאות
supabase/migrations/0002_inventory.sql   הטבלאות, התצוגות והפונקציות של המלאי
supabase/migrations/0003_leave_neatsystem.sql  העתקה חד-פעמית של המשתמשים מ-NeatSystem (לא עושה כלום בלי hub)
supabase/migrations/0004_bom.sql         BOM (ירד מהאתר, הטבלאות נשארו), ושלושה צוותים בלבד (בנייה, תוכנה, שרטוט)
supabase/migrations/0005_demo.sql        נתוני דמו ו-inventory.clear_demo()
supabase/migrations/0006_hardening.sql   תמונות מחוץ לרשימה (מהירות), אבטחה, שמירת היסטוריה
supabase/migrations/0013_projects_and_loans.sql  סימון "פרויקט", העברת מקום עם האזורים שבו, השאלה מזיזה מלאי
supabase/migrations/0014_unpack_checklists.sql  צ'קליסט פריקה בסדנה וצ'קליסט החזרה ממיקום זמני
supabase/migrations/0015_item_counting.sql  ספירה לפי חלק: כל כמה ימים, וסימון עד שסופרים
supabase/migrations/0016_checklist_loans.sql  השאלות בתוך שורות הצ'קליסט, וציוד שלקחנו מקבוצות אחרות
supabase/migrations/0019_area_labels.sql  מה כתוב על אזור בתמונה: השם שלו או מה שיש בו (כללי, ולמקום מסוים)
supabase/migrations/0022_boxes_lost_delete.sql  צ'קליסט: הסרת ארגז, ארגז שלא נלקח, חלק שאבד ונמצא, ומחיקה בכל שלב
supabase/migrations/0023_unit_weight_in_list.sql  משקל יחידה ברשימת החלקים, כדי להראות גרמים וקילוגרמים
supabase/migrations/0025_pack_from_drawers.sql    סימון בצ'קליסט לוקח גם מהמגירות שבתוך הארון, וביטול מחזיר כל יחידה לאן שהייתה
supabase/migrations/0026_item_templates.sql       תבניות לחלק חדש (עורכים בהגדרות)
supabase/migrations/0027_import_items.sql         הוספת הרבה חלקים מקובץ אקסל, הכול או כלום
supabase/migrations/0028_part_templates.sql       תבניות עם רשימת שדות (במקום טקסט עם פסיקים), מחיקה וסדר
supabase/tests/                          בדיקות SQL
src/App.tsx                              הדפים והכתובות שלהם
src/pages/                               תיקייה לכל דף: parts, item, import (אקסל), locations, packing, people, settings, labels, scan.
                                         בכל תיקייה הדף עצמו, החלקים שלו, והלוגיקה שלו ב-hooks (use….ts)
src/components/                          מה שמשותף לכמה דפים:
  ui/                                    חלון, שדה, תג, הודעת שגיאה, כפתור "עוד", כפתור חזרה
  photo/                                 תמונת מקום עם סימונים, סימון ועריכה של אזורים, תמונת חלק
  stock/                                 החלונות שמשנים מלאי: קובץ לכל פעולה, ו-StockDialogView שפותח את המתאים
  shell/, gate/, brand/                  הכותרת והתפריט, הכניסה לאתר, הלוגו והאייקונים
  feedback/, guide/                      כפתור המשוב, ההדרכה
src/lib/                                 קוד בלי מסך
  api/                                   כל הפניות למסד הנתונים, קובץ לכל נושא. רק כאן מדברים עם Supabase
  session.tsx, useLoad.ts, useAction.ts  מי מחובר, טעינת נתונים, הרצת פעולה עם הודעת שגיאה
  guide/, practice/                      הצעדים של ההדרכה, והסדנה המומצאת שהיא רצה עליה
  ask.ts                                 שאלה לפני פעולה שקשה לבטל, בחלון של האתר (במקום window.confirm)
  places.ts, packing.ts, rect.ts …       חוקים וחישובים, בלי React
  labels.ts, format.ts, placeNames.ts    שמות בעברית, מספרים ותאריכים, שמות של מקומות
src/practice/                            האתר בתוך המסגרת של ההדרכה
src/styles/                              העיצוב, קובץ לכל נושא. הסדר ב-index.css חשוב
```

## עיצוב
- צבעים: כחול כהה (#102a4c) וכתום (#f28c28), הצבעים של הקבוצה. פונט Rubik.
- לוגו: TeaMlay (ה-M הגדולה בכתום, כדי שיראו גם Team וגם מלאי), ומתחתיו טימלאי בקטן.
- **Neat mode**: מצב כהה בכחול כהה וכתום בהיר. מתג בסרגל העליון, הבחירה נשמרת בדפדפן (ברירת מחדל לפי הגדרת המכשיר).
- בטלפון הסרגל עובר לתחתית המסך.

## הדרכה
כפתור סימן השאלה פותח הדרכה שמחולקת לשלבים. כל אחד רואה רק שלבים שמתאימים להרשאות שלו.
כל שלב עובר על תהליך שלם, בדפים האמיתיים של האתר, אבל על סדנה מומצאת: הוא נפתח במסגרת (iframe) נפרדת שאין לה חיבור למסד הנתונים, ושום דבר לא נשמר.

- `src/lib/guide/chapters/`: הצעדים והטקסטים, קובץ לכל נושא. צעד מוצא את הכפתור לפי מה שכתוב עליו, או לפי `data-tour`.
- `src/lib/practice/`: הסדנה המומצאת (`world.ts`) והחוקים של המלאי והצ'קליסטים בזיכרון. כשמיגרציה משנה פונקציה או תצוגה שההדרכה משתמשת בה, משנים גם כאן.
- `src/practice/`: האתר בתוך המסגרת, והמעבר בין הצעדים.

אחרי שינוי בדף או בצעדים: `npm run test:guide`. הבדיקה עוברת על כל השלבים, קדימה ואחורה, במחשב ובטלפון, ואומרת איזה צעד לא מוצא את מה שהוא מראה (צריך Playwright).

## התקנה כאפליקציה (PWA)
אפשר להתקין את האתר על טלפון או מחשב: `public/manifest.webmanifest` (שם, אייקונים, קיצורים) ו-`public/sw.js`.
הכפתור מופיע רק איפה שאפשר להתקין (`src/lib/install.ts`). באייפון אין לדפדפן חלון התקנה, אז הכפתור מראה הסבר.
`sw.js` שומר רק את קבצי האתר, כדי שהאפליקציה תיפתח גם בקליטה חלשה. הנתונים תמיד מגיעים מהרשת.

## עדכוני מסד נתונים (אוטומטי)
כל מיזוג ל-main מריץ קודם את `scripts/migrate.sh`: הוא מריץ רק מיגרציות חדשות שעוד לא רצו (רשומות ב-`inventory.schema_migrations`), ורק אחר כך האתר עולה.
צריך פעם אחת secret בשם `SUPABASE_DB_URL` בריפו (Settings → Secrets and variables → Actions):
מ-Supabase → Connect → Session pooler, עם סיסמת מסד הנתונים במקום `[YOUR-PASSWORD]`.
בלי ה-secret העלייה נעצרת והאתר הקיים נשאר כמו שהוא.

## משוב → GitHub issue
כפתור "משוב" בסרגל העליון: צילום של המסך, ציור עליו, כותרת ופרטים. זה נשמר ב-`inventory.feedback` (מי שלח נלקח מהפרופיל בשרת),
ו-`.github/workflows/feedback.yml` (כל 5 דקות) פותח issue עם התמונה (בענף `feedback-screenshots`) בעזרת ה-token של הריפו עצמו, כך שלמשתמשים לא צריך חשבון GitHub.

**מיידי (אופציונלי):** עם שני secrets בריפו זה קורה מיד:
- `TEAMLAY_GITHUB_TOKEN`: fine-grained token לריפו הזה בלבד (Contents, Issues, Pull requests: Read and write). ה-deploy מעתיק אותו ל-Supabase Vault, והמסד מעיר את `feedback.yml` ברגע שנשמר משוב.
- `CLAUDE_CODE_OAUTH_TOKEN` (מ-`claude setup-token`) או `ANTHROPIC_API_KEY` (מ-console.anthropic.com): `.github/workflows/claude-fix.yml` רץ על כל issue חדש ופותח PR עם הצעת תיקון. אף פעם לא ממזג.

מגבלות: עד 10 משובים לאדם ברבע שעה (ו-20 בשעה), ועד 10 הרצות תיקון ברבע שעה לכל הריפו. מעבר לזה ה-issue מקבל תווית `claude-later`, ואפשר להריץ ידנית (Actions → claude-fix → Run workflow).
שימו לב: הריפו ציבורי, אז גם ה-issues והתמונות ציבוריים.
