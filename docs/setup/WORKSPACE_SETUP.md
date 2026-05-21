# התקנת סביבת עבודה — Grid CMS Platform

מסמך זה מיועד לשלב שלפני תחילת עבודה עם מודלים וסוכני קוד.

הפקודות מותאמות ל־PowerShell ב־Windows.

---

## 1. דרישות מוקדמות

יש לוודא שמותקנים:

- Node.js LTS עדכני.
- Git.
- VS Code או עורך אחר.
- Docker Desktop, עבור Supabase local.
- Supabase CLI.
- pnpm או npm. בשלב ראשון אפשר npm כדי לשמור על פשטות.

בדיקות:

```powershell
node -v
npm -v
git --version
docker --version
supabase --version
```

---

## 2. יצירת ריפו חדש

```powershell
mkdir D:\Projects\grid-cms-platform
cd D:\Projects\grid-cms-platform
git init
```

להעתיק לתוך הריפו את תיקיית `docs` ואת `README.md` מהמסמכים שהוכנו.

---

## 3. יצירת פרויקט Next.js

מתוך התיקייה החדשה:

```powershell
npx create-next-app@latest .
```

בחירות מומלצות:

```text
TypeScript: Yes
ESLint: Yes
Tailwind CSS: Yes
src directory: Yes
App Router: Yes
Turbopack: לפי העדפה, אפשר Yes
Import alias: Yes
```

---

## 4. התקנות ראשונות

```powershell
npm install @supabase/supabase-js zod
npm install react-grid-layout
npm install -D @types/react-grid-layout
```

בהמשך, ורק כשצריך:

```powershell
npm install framer-motion
npm install react-hook-form
```

---

## 5. Supabase local

```powershell
supabase init
supabase start
```

לשמור את הערכים ש־Supabase מציג:

- API URL
- anon key
- service role key — רק לשרת/סקריפטים, לא לקליינט.

---

## 6. קובץ env מקומי

ליצור `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=PASTE_LOCAL_ANON_KEY_HERE
SUPABASE_SERVICE_ROLE_KEY=PASTE_LOCAL_SERVICE_ROLE_KEY_HERE
```

אסור להעלות `.env.local` לגיט.

---

## 7. הרצה

```powershell
npm run dev
```

בדיקה:

```text
http://localhost:3000
```

---

## 8. בדיקות חובה אחרי שינויים משמעותיים

```powershell
npx tsc --noEmit
npm run build
```

---

## 9. סדר עבודה מומלץ עם מודלים

לפני כל מודל:

1. לוודא שה־repo נקי או לעשות commit.
2. לתת למודל לקרוא:
   - `docs/state/PROJECT_STATE.md`
   - `docs/state/AGENT_RULES.md`
   - `docs/state/COLLABORATION_MODEL.md`
3. לתת משימה קטנה ומוגדרת.
4. לדרוש ממנו לעדכן `PROJECT_STATE.md` בסוף.
5. להריץ בדיקות.
6. לעשות commit קטן.

---

## 10. כלל בטיחות

אין להריץ פעולות מול Supabase remote בשלב זה. כל העבודה היא local בלבד עד החלטה מפורשת אחרת.

