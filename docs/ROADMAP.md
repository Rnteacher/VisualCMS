# תוכנית פעולה — Grid CMS Platform

עודכן: מאי 2026  
מטרה: בנייה הדרגתית של CMS ויזואלי מבוסס גריד, וידג'טים ו־Next.js/Supabase.

---

## שלב 0 — החלטות יסוד וריפו חדש

### מטרות

- לפתוח ריפו חדש ונקי.
- לא להמשיך על בסיס הריפו הקודם של אתר החממה.
- לשמור את המסמכים בתיקיית `docs`.
- להגדיר סטאק, כללי עבודה וחלוקת עבודה למודלים.

### תוצרים

- `README.md`
- `docs/SYSTEM_SPEC.md`
- `docs/ROADMAP.md`
- `docs/state/PROJECT_STATE.md`
- `docs/state/AGENT_RULES.md`
- `docs/state/COLLABORATION_MODEL.md`
- `docs/state/MODEL_STATE.json`

---

## שלב 1 — הקמת סביבת בסיס

### מטרות

- Next.js App Router.
- TypeScript strict.
- Tailwind.
- Supabase local.
- Auth בסיסי.
- Admin shell.

### משימות

1. יצירת פרויקט Next.js חדש.
2. התקנת Tailwind.
3. התקנת Supabase client/server helpers לפי הגישה העדכנית של הפרויקט.
4. חיבור Supabase local.
5. יצירת migration בסיסית:
   - sites
   - profiles / roles בסיסיים
   - pages
6. יצירת layout עברי RTL.
7. יצירת `/admin` בסיסי.
8. יצירת `/admin/login`.
9. הגנה על `/admin/**`.

### בדיקות

```powershell
npx tsc --noEmit
npm run build
```

---

## שלב 2 — מודל עמודים בסיסי

### מטרות

- ליצור pages table.
- ליצור CRUD בסיסי לעמודים.
- לשמור layout JSON עצמאי.

### משימות

1. הגדרת `Page` ו־`PageLayout` ב־TypeScript.
2. יצירת services לקריאה/כתיבה של pages.
3. יצירת רשימת עמודים ב־admin.
4. יצירת עמוד חדש.
5. עריכת metadata:
   - title
   - slug
   - status
   - seo_title
   - seo_description
6. שמירה ל־Supabase.
7. preview route.

---

## שלב 3 — Grid Builder Spike

### מטרות

להוכיח שאפשר לבנות עורך ויזואלי מבוסס React Grid Layout בלי להינעל עליו.

### משימות

1. התקנת React Grid Layout.
2. יצירת schema פנימי:
   - Section
   - WidgetInstance
   - Placement
   - ResponsivePlacements
3. יצירת adapter:
   - internal schema -> RGL layouts
   - RGL layouts -> internal schema
4. יצירת `/admin/grid-test`.
5. יצירת editor עם local state בלבד.
6. יצירת preview renderer שאינו משתמש ב־React Grid Layout.
7. הצגת JSON מתחת לעורך.

### כלל קשיח

React Grid Layout לא נכנס ל־public renderer.

---

## שלב 4 — Widget Registry ראשון

### מטרות

להפוך ווידג'טים למערכת מסודרת ולא לרכיבים מפוזרים.

### ווידג'טים ראשונים

- Hero.
- RichText.
- Image.
- CTA.

### לכל ווידג'ט צריך להיות

- type.
- label.
- category.
- default props.
- prop schema.
- editor controls.
- renderer.
- grid constraints.
- responsive defaults.

---

## שלב 5 — Public Renderer אמיתי

### מטרות

- רינדור עמודים לפי layout JSON.
- CSS Grid נקי.
- Tailwind + CSS variables.
- תמיכה ב־RTL.
- תמיכה ב־theme tokens.

### משימות

1. יצירת `GridPageRenderer`.
2. יצירת `SectionRenderer`.
3. יצירת `WidgetRenderer`.
4. יצירת fallback לשגיאות ווידג'ט.
5. יצירת preview mode.
6. בדיקת מובייל.

---

## שלב 6 — שמירה ופרסום

### מטרות

לחבר את העורך לעמודים אמיתיים.

### משימות

1. פתיחת עמוד ב־admin editor.
2. טעינת layout מ־Supabase.
3. שמירת draft.
4. publish.
5. duplicate page.
6. version history בסיסי.
7. restore version.

---

## שלב 7 — Branding Settings

### מטרות

לאפשר הגדרת ברנדינג גלובלי.

### משימות

1. טבלת `site_branding` או שדה `branding` ב־sites.
2. UI להגדרת:
   - logo
   - colors
   - fonts
   - radius
   - spacing
3. יצירת CSS variables.
4. החלת variables באתר הציבורי ובעורך.
5. preview לשינויים.

---

## שלב 8 — Theme System

### מטרות

לאפשר ערכות עיצוב שונות.

### משימות

1. הגדרת theme presets.
2. theme registry.
3. widget variants.
4. section presets.
5. בחירת theme לאתר.
6. בחירת override לעמוד.
7. שמירה והחלה.

---

## שלב 9 — Media Library

### מטרות

ניהול מדיה אמיתי.

### משימות

1. Supabase Storage bucket.
2. טבלת media_assets.
3. העלאת תמונות.
4. בחירת תמונה מתוך ספרייה.
5. alt text.
6. תיקיות/תגיות בעתיד.
7. וידאו וקבצים בהמשך.

---

## שלב 10 — CPT בסיסי

### מטרות

להוסיף מודל תוכן דינמי.

### משימות

1. טבלת content_types.
2. טבלת content_items.
3. Field definitions.
4. יצירת CPT דרך admin.
5. יצירת פריט תוכן.
6. עריכת שדות.
7. הצגת פריטים ב־admin.

### CPT ראשון מומלץ

Projects.

---

## שלב 11 — Templates: Single / Listing / Archive

### מטרות

לאפשר בניית תבניות דינמיות.

### משימות

1. Single template ל־Projects.
2. Listing widget שמושך Projects.
3. Archive route דינמי.
4. Dynamic field binding.
5. Query controls.
6. Filter controls.

---

## שלב 12 — Motion System בסיסי

### מטרות

להוסיף אנימציות בצורה מבוקרת.

### משימות

1. Motion presets.
2. hover effects.
3. reveal on scroll.
4. reduced motion fallback.
5. controls בעורך.
6. לא להכניס motion אקראי ישירות לווידג'טים.

---

## שלב 13 — Advanced Sections

### מטרות

לבנות יכולות ויזואליות מתקדמות.

### רכיבים

- Complex Hero.
- Split Scroll.
- Background Swap.
- Horizontal Scroll.
- Scroll Snapping.
- Timeline Story.

### גישה

כל רכיב מתקדם ייבנה כ־section type ייעודי, לא כערימה של hacks בתוך grid רגיל.

---

## שלב 14 — Galleries and Carousels

### מטרות

- Carousel of anything.
- Modern galleries.
- Video gallery.

### משימות

1. בחירת ספריית carousel או בנייה פנימית.
2. RTL support.
3. accessibility.
4. dynamic source.
5. manual source.
6. variants.

---

## שלב 15 — School Module 1: Forms + PDF

### מטרות

מערכת טפסים חכמה עם חתימה ו־PDF בעברית.

### משימות

1. Form builder.
2. שדות בסיסיים.
3. conditional logic בסיסי.
4. signature field.
5. submissions table.
6. PDF generator בעברית.
7. שליחת מייל.
8. הרשאות צפייה.

---

## שלב 16 — School Module 2: Calendar / Timetable / Gantt

### מטרות

להתחיל שכבת תפעול בית־ספרית.

### משימות

1. Timetable CPT / tables.
2. Rooms relation.
3. Staff relation.
4. Google Calendar read integration.
5. Gantt yearly view.
6. Embeddable widgets.

---

## שלב 17 — School Module 3: Rooms, Equipment, Meetings

### מטרות

ניהול משאבים ותיאומים.

### משימות

1. Rooms.
2. Room bookings.
3. Equipment catalog.
4. Equipment loans.
5. Meeting booking.
6. Notifications.
7. Calendar integration.

---

## שלב 18 — Blog / Newspaper / Newsletter

### מטרות

שכבת תוכן ופרסום.

### משימות

1. Blog CPT.
2. Authors.
3. Sections/categories.
4. Editorial status.
5. Newsletter builder.
6. Auto-generate newsletter from posts.
7. Mailing provider integration.

---

## שלב 19 — Social Publishing

### מטרות

שליחה או הכנה לפרסום לרשתות.

### משימות

1. Social post draft מתוך פוסט.
2. התאמת טקסט.
3. תמונה.
4. אישור ידני.
5. Export/copy בשלב ראשון.
6. Meta API בעתיד.

---

## שלב 20 — Productization

### מטרות

להפוך את המערכת מפלטפורמה פנימית למוצר שניתן לשכפל.

### משימות

1. Multi-site אמיתי.
2. Installer.
3. Theme marketplace פנימי.
4. Plugin/module registry.
5. Documentation.
6. Tests.
7. CI/CD.
8. Migration strategy.

