# מלאי · Neat Team 1943

מערכת המלאי של הסדנה: מה יש, כמה, איפה זה גר, איפה זה עכשיו, ואריזה לתחרויות.
אתר סטטי ב-GitHub Pages, הנתונים ב-Supabase.

## איך זה בנוי

- **Supabase**: פרויקט `teamlay`, אותו פרויקט של NeatSystem. המשתמשים, הצוותים וההרשאות הם של NeatSystem (`hub`).
  המלאי מוסיף שתי סכימות:
  - `inventory`: הטבלאות. סגורות לגמרי ללקוח.
  - `inventory_api`: מה שהאתר קורא. כל שינוי עובר דרך פונקציה שבודקת הרשאה ורושמת ביומן.
- **האתר**: Vite + React + TypeScript, בעברית, מתאים לטלפון ולמחשב.

### הרעיון המרכזי: בית ומיקום נוכחי

כל שורת מלאי היא חלק × מצב × **בית** × **מיקום נוכחי**.
הבית הוא הארון שהחלק שייך אליו. המיקום הנוכחי הוא איפה הוא באמת עכשיו (רובוט, טוט לתחרות).
כשהם שונים, החלק "מחוץ למקום", עם תאריך חזרה. "החזרה למקום" מחזירה אותו לבית שלו.

### הרשאות (בטבלת ההרשאות של NeatSystem, קבוצת "מלאי")

| הרשאה | מה | ברירת מחדל |
|---|---|---|
| `inventory.move` | הזזה, החזרה למקום, סימון באריזה | כולם |
| `inventory.adjust` | הוספה/הורדה, מצב, ספירה | כולם |
| `inventory.edit_team` | חלקים ומקומות של הצוות שלי | רש"צ, קפטן |
| `inventory.edit_all` | כל החלקים והמקומות | מנטור, מנהל |
| `inventory.pack` | רשימות אריזה, השאלות, "הכל ארוז" | רש"צ, קפטן, מנטור, מנהל |
| `inventory.manage` | מצבים, סוגי חלקים, מחיקות | מנטור, מנהל |

לסוגי חלק "רק הזזה" (כלים, חלקים קבועים) חברי צוות לא משנים כמות, רק מזיזים.

## הרצה מקומית

```bash
npm install
cp .env.production .env.local   # אותם ערכים ציבוריים לפיתוח
npm run dev
npm run test:db              # המיגרציה + 55 בדיקות על Postgres מקומי (16+, לא כ-root)
```

## הקמה (פעם אחת)

1. **Supabase** (`teamlay`):
   1. המיגרציה `supabase/migrations/0001_inventory.sql` כבר הורצה. מותר להריץ שוב.
   2. Settings → API → Exposed schemas: להוסיף `inventory_api`.
   3. Authentication → URL Configuration → Redirect URLs: להוסיף `https://neatteam1943.github.io/Inventory/` (ולפיתוח `http://localhost:5173/`).
2. **GitHub** (הריפו הזה):
   1. Settings → Pages → Source: GitHub Actions.
   2. אין צורך ב-Secrets: הכתובת והמפתח הציבורי (publishable) נמצאים ב-`.env.production`. הם ציבוריים בכל מקרה, וההגנה היא ה-RLS והפונקציות בשרת.

## כשמצטרפים ל-NeatSystem

המיגרציה כבר רצה על ה-`hub` האמיתי, אז אין העברת נתונים.
מעבירים את `src/` לטאב `src/features/inventory`, ואת המיגרציה ל-`0004_inventory.sql` שם.

## מבנה

```
supabase/migrations/0001_inventory.sql   הטבלאות, התצוגות והפונקציות
supabase/tests/                          בדיקות SQL (00b_hub_stub.sql = תחליף ל-hub של NeatSystem, רק לבדיקות)
src/lib/                                 api, session, types
src/pages/                               חלקים, חלק, מקומות, מחוץ למקום, תחרויות, ניהול
src/components/                          תמונת מקום עם סימונים, דיאלוגים של מלאי
```
