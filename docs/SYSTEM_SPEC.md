# אפיון מערכת — Grid CMS Platform

עודכן: מאי 2026  
סטטוס: מסמך יסוד לריפו חדש  
שפה ראשית: עברית / RTL  
טכנולוגיות יעד: Next.js, Supabase, Tailwind, TypeScript

---

## 1. חזון המערכת

המטרה היא לבנות מערכת CMS ויזואלית מודרנית לבניית אתרים דינמיים, עם עורך דפים מבוסס גריד ווידג'טים. המערכת מתחילה מתוך צורך אמיתי של בית ספר, אך מתוכננת כפלטפורמה כללית שיכולה בעתיד לשמש גם ארגונים, מוסדות חינוך, קהילות ואתרים תוכניים מורכבים.

המערכת אינה אמורה להיות שכפול של WordPress, Elementor או Wix. היא לוקחת מהם השראה, אבל מגדירה מודל אחר:

- לא PHP ולא WordPress.
- לא עורך חופשי לחלוטין שמאפשר כאוס.
- לא מערכת בלוקים ליניארית בלבד.
- כן עורך גרידי מודרני.
- כן ווידג'טים טיפוסיים ומוגדרים.
- כן מודל תוכן דינמי כמו CPT.
- כן תבניות סינגל, ארכיב, ליסטינג ומודולים.
- כן ברנדינג גלובלי וערכות עיצוב.
- כן אנימציות, גלריות, קרוסלות וסקרולינג מתקדם.
- כן מודולים ייעודיים לבית ספר.

העיקרון המוביל:

> חופש קומפוזיציוני בתוך מערכת חוקים שמגינה על העיצוב, התוכן, הריספונסיביות והתחזוקה.

---

## 2. עקרונות מוצר

### 2.1 מערכת קודם, אתר אחר כך

האתר הראשון יהיה כנראה אתר בית ספר, אך אין להתחיל מהכנסת תוכן. קודם צריך לבנות את שכבת המערכת:

- מודל תוכן.
- עורך ויזואלי.
- מערכת ווידג'טים.
- גריד ריספונסיבי.
- ניהול תבניות.
- ניהול ברנדינג.
- הרשאות.
- מדיה.
- פרסום וגרסאות.

רק לאחר מכן מכניסים תוכן ממשי.

### 2.2 לא להינעל לספריית UI אחת

React Grid Layout יכול לשמש כמנוע עריכה לגריד, אבל אסור שהוא יהיה מודל הנתונים של המערכת.

המערכת תשמור schema עצמאי, למשל:

```ts
PageLayout -> Sections -> Widgets -> Placements -> Props
```

React Grid Layout יהיה adapter בלבד:

```text
Internal Grid Schema <-> React Grid Layout Layouts
```

אם בעתיד React Grid Layout מגביל את המערכת, מחליפים את שכבת העריכה בלי לשבור את ה־DB, ה־renderer או ה־API.

### 2.3 הפרדה בין תוכן, מבנה, עיצוב והתנהגות

יש להפריד בין ארבע שכבות:

1. **Content** — הטקסטים, התמונות, הווידאו, הנתונים.
2. **Structure** — sections, grid, widgets, templates.
3. **Design** — themes, tokens, fonts, spacing, colors.
4. **Behavior** — animations, hover, scroll effects, carousel behavior, filters.

אסור לערבב הכול לתוך HTML חופשי.

### 2.4 Editor ≠ Public Renderer

העורך יכול להשתמש בספריות גרירה, resize, panels ו־debug UI.

האתר הציבורי צריך להיות נקי:

- בלי React Grid Layout.
- בלי קוד עורך.
- בלי state כבד.
- CSS Grid רגיל.
- Tailwind / CSS variables.
- Server rendering ככל האפשר.
- SEO ונגישות.

---

## 3. קהלי יעד

### 3.1 עורך פשוט

איש צוות או משתמש לא־טכני שרוצה לערוך עמוד, להוסיף ווידג'ט, להחליף תמונה, ליצור עמוד נחיתה או לעדכן מידע.

צריך לקבל:

- ממשק ברור.
- פעולות בטוחות.
- מעט החלטות טכניות.
- preview אמין.
- undo/versioning.
- ברירות מחדל טובות.

### 3.2 מנהל אתר

אדם שמגדיר את האתר ברמה גבוהה:

- צבעים.
- פונטים.
- לוגו.
- תפריטים.
- תבניות.
- סוגי תוכן.
- הרשאות.
- אינטגרציות.

### 3.3 מפתח / סוכן קוד

מי שמוסיף ווידג'טים, מודולים, integrations ותשתיות.

צריך לקבל:

- schema ברור.
- registry לווידג'טים.
- conventions קשיחים.
- בדיקות build/typecheck.
- state docs מעודכנים.

### 3.4 משתמש ציבורי

מבקר באתר: הורה, תלמיד, לקוח, שותף, קהילה או קורא.

צריך לקבל אתר מהיר, יפה, ברור, נגיש, ריספונסיבי ואמין.

---

## 4. רכיבי ליבה

## 4.1 Site Workspace

המערכת צריכה לתמוך ביותר מאתר אחד בעתיד, גם אם MVP מתחיל מאתר יחיד.

ישות בסיסית:

```ts
Site {
  id: string
  name: string
  slug: string
  defaultLocale: string
  direction: 'rtl' | 'ltr'
  branding: BrandingSettings
  themeId: string
  createdAt: string
  updatedAt: string
}
```

בשלב הראשון אפשר להחזיק אתר יחיד, אבל לא לקודד הנחה קשיחה שאין ריבוי אתרים.

---

## 4.2 Pages

עמוד הוא route ציבורי או פנימי באתר.

```ts
Page {
  id: string
  siteId: string
  slug: string
  title: string
  status: 'draft' | 'published' | 'archived'
  seo: SeoSettings
  layout: PageLayout
  templateId?: string
  createdAt: string
  updatedAt: string
  publishedAt?: string
}
```

יכולות:

- יצירת עמוד.
- עריכת עמוד.
- Preview.
- Publish.
- Draft.
- Version history.
- Duplicate.
- Restore.
- SEO metadata.
- הגדרת הרשאות עריכה.

---

## 4.3 Grid Page Builder

עורך הדפים מבוסס על sections, שכל section יכולה להיות grid.

```ts
PageLayout {
  version: number
  sections: Section[]
}

Section {
  id: string
  type: 'grid' | 'hero-canvas' | 'scroll-scene' | 'listing' | 'custom'
  settings: SectionSettings
  responsive: ResponsiveSectionSettings
  widgets: WidgetInstance[]
  placements: ResponsivePlacements
}
```

### דרישות לגריד

- 12 עמודות בדסקטופ.
- 8 או 6 בטאבלט.
- 2 או 1 במובייל.
- gap גלובלי לפי theme.
- אפשרות min/max width לווידג'טים.
- אפשרות locking.
- אפשרות snap.
- אפשרות hidden per breakpoint.
- אפשרות reorder במובייל.
- אפשרות auto-stack במובייל.

### התנהגות עורך

- drag.
- resize.
- add widget.
- duplicate widget.
- delete widget.
- select widget.
- edit props.
- responsive mode switcher.
- zoom/pan בעתיד.
- grid overlay.
- rulers/guides בעתיד.

---

## 4.4 Widgets

ווידג'ט הוא יחידת UI טיפוסית עם props, renderer, editor controls ו־constraints.

```ts
WidgetDefinition {
  type: string
  label: string
  category: string
  defaultProps: object
  constraints: WidgetConstraints
  editor: WidgetEditor
  renderer: WidgetRenderer
}
```

### קטגוריות ווידג'טים בסיסיות

#### תוכן

- Rich Text.
- Heading.
- Paragraph.
- Quote.
- Button.
- Icon.
- HTML Embed מוגבל ובטוח.

#### מדיה

- Image.
- Video.
- Audio.
- Gallery.
- Video Gallery.
- Before/After.
- Lightbox.

#### Layout

- Grid Section.
- Tabs.
- Accordion.
- Cards.
- Columns.
- Sticky Panel.
- Split Section.

#### Marketing

- Hero.
- CTA.
- Feature Cards.
- Testimonials.
- Logos Strip.
- FAQ.
- Pricing בעתיד.

#### Dynamic Content

- Listing Grid.
- Archive Loop.
- Related Items.
- Query Carousel.
- Featured Item.
- Search Results.
- Filters.

#### School Modules

- Timetable.
- Annual Gantt.
- Period Gantt.
- Staff Directory.
- Role Holders.
- Forms.
- Meeting Booking.
- Room Booking.
- Equipment Loan.
- Blog/Newspaper.
- Newsletter Signup.
- Calendar Events.

---

## 4.5 CPT — Custom Post Types

המערכת צריכה לאפשר יצירת סוגי תוכן דינמיים, כמו WordPress CPT, אבל במודל מודרני ובטוח.

דוגמאות:

- Projects.
- Staff Members.
- Events.
- Blog Posts.
- News Articles.
- Rooms.
- Equipment Items.
- Forms.
- Classes / Groups.
- Timetable Entries.
- Gantt Items.
- Students בעתיד, בזהירות ובהרשאות מתאימות.

```ts
ContentType {
  id: string
  siteId: string
  key: string
  labelSingular: string
  labelPlural: string
  fields: FieldDefinition[]
  taxonomies: TaxonomyBinding[]
  supports: ContentTypeSupports
  templates: ContentTypeTemplates
}
```

### שדות אפשריים

- text.
- textarea.
- richText.
- number.
- boolean.
- date.
- datetime.
- image.
- gallery.
- video.
- file.
- relation.
- repeater.
- select.
- multiSelect.
- color.
- url.
- email.
- phone.
- location.
- signature.

### תמיכה נדרשת

- validation.
- required fields.
- default values.
- field groups.
- conditional logic.
- private/public fields.
- field-level permissions בעתיד.

---

## 4.6 Taxonomies / Categories

צריך לאפשר קטגוריות, תגיות ומיון היררכי או שטוח.

```ts
Taxonomy {
  id: string
  siteId: string
  key: string
  label: string
  hierarchical: boolean
  appliesTo: string[]
}
```

דוגמאות לבית ספר:

- תחום: הפקה / מייקרס / הייטק / בין־תחומי.
- שכבה.
- קבוצה.
- שנה.
- סוג פרויקט.
- סוג אירוע.
- קהל יעד.

---

## 4.7 Templates

המערכת צריכה לתמוך בתבניות דינמיות:

### Single Template

תבנית לפריט בודד מסוג תוכן.

דוגמה:

- פרויקט יחיד.
- איש צוות יחיד.
- כתבת עיתון יחידה.
- אירוע יחיד.

### Listing Template

רשימה ידנית או דינמית של פריטים.

יכולות:

- Query לפי CPT.
- פילטר לפי taxonomy.
- מיון.
- pagination.
- infinite scroll בעתיד.
- grid/list/carousel.

### Archive Template

עמוד ארכיב דינמי לפי סוג תוכן או קטגוריה.

דוגמאות:

- `/projects`
- `/projects/makers`
- `/news`
- `/events/2026`

### Dynamic Field Binding

בתוך ווידג'טים צריך לאפשר binding לשדות דינמיים:

```text
Title widget -> currentPost.title
Image widget -> currentPost.featuredImage
RichText widget -> currentPost.content
```

---

## 4.8 Themes and Branding

יש להפריד בין theme לבין branding.

### Branding

הגדרות גלובליות של אתר מסוים:

- לוגו ראשי.
- לוגו כהה/בהיר.
- favicon.
- צבעי מותג.
- פונטים.
- radius בסיסי.
- spacing scale.
- grid defaults.
- social links.

### Theme

ערכת עיצוב שמגדירה אופי ויזואלי:

- typography scale.
- cards.
- buttons.
- backgrounds.
- shadows.
- borders.
- animations defaults.
- section presets.
- widget variants.

```ts
ThemePreset {
  id: string
  name: string
  tokens: ThemeTokens
  widgetVariants: Record<string, VariantDefinition[]>
  sectionPresets: SectionPreset[]
}
```

### דרישות

- אפשרות לבחור theme לאתר.
- אפשרות לבחור theme לעמוד.
- אפשרות override מוגבל ל־section/widget.
- CSS variables גלובליים.
- תמיכה מלאה בעברית ו־RTL.
- פונטים דרך Google Fonts או assets מקומיים.

---

## 4.9 Visual Motion System

המערכת צריכה לכלול שכבת motion מוגדרת, לא אנימציות אקראיות בכל קומפוננטה.

### סוגי אנימציות

- hover.
- entrance.
- scroll reveal.
- parallax.
- sticky transitions.
- background image swap.
- horizontal scrolling.
- scroll snapping.
- two-column asymmetric scroll.
- hero layered motion.
- carousel motion.

```ts
MotionPreset {
  id: string
  trigger: 'hover' | 'inView' | 'scrollProgress' | 'pageLoad'
  effect: string
  duration: number
  easing: string
  reducedMotionFallback: boolean
}
```

### דרישות נגישות

- תמיכה ב־prefers-reduced-motion.
- לא להסתיר תוכן קריטי מאחורי אנימציה.
- לא לשבור מקלדת/קוראי מסך.

---

## 4.10 Advanced Scrolling

יכולות עתידיות:

### Background Swap on Scroll

Section ארוך שבו תמונת רקע משתנה לפי progress או לפי panels.

### Split Scroll

שתי עמודות:

- עמודה אחת sticky.
- עמודה שנייה נגללת.
- אפשרות להחלפת תמונה/וידאו לפי טקסט.

### Horizontal Scroll

אזור שבו גלילה אנכית מתורגמת לתנועה אופקית.

### Scroll Snapping

מסכים או panels עם snapping.

### Timeline / Story Scroll

מבנה storytelling לפרויקטים, תהליכים או היסטוריה.

---

## 4.11 Complex Hero Builder

צריך לאפשר הירו מורכב, אבל לא חופשי מדי.

יכולות:

- שכבות.
- תמונת רקע / וידאו רקע.
- טקסט.
- כפתורים.
- מדבקות / badges.
- overlay.
- gradient.
- motion layer.
- parallax עדין.
- responsive safe zones.

הירו מורכב יכול להיות סוג section ייחודי:

```ts
HeroCanvasSection {
  layers: HeroLayer[]
  layout: ResponsiveHeroLayout
  motion: HeroMotionSettings
}
```

---

## 4.12 Carousels and Galleries

צריך לבנות מערכת קרוסלות כללית, לא קרוסלה אחת לתמונות בלבד.

### Carousel of Anything

קרוסלה יכולה להציג:

- תמונות.
- וידאו.
- כרטיסי פרויקט.
- אנשי צוות.
- פוסטים.
- אירועים.
- ציטוטים.
- חדרים.
- ציוד.

יכולות:

- source ידני.
- source דינמי מ־CPT.
- autoplay אופציונלי.
- arrows/dots/progress.
- thumbnails.
- responsive slides per view.
- accessibility.
- RTL.

### Modern Galleries

- masonry.
- justified grid.
- lightbox.
- video gallery.
- mixed media gallery.
- filtered gallery.

---

## 5. מודולים ייעודיים לבית ספר

המערכת צריכה לכלול שכבת School Modules. אלה לא חייבים להיות ב־MVP, אבל האדריכלות צריכה לאפשר אותם.

## 5.1 מערכת שעות

יכולות:

- קבוצות.
- שכבות.
- מורים/מנטורים.
- חדרים.
- פעילויות.
- חזרות שבועיות.
- חריגים.
- תצוגת תלמיד/קבוצה/צוות/חדר.
- הטמעה בעמודים כווידג'ט.

## 5.2 גאנט תקופתי ושנתי

יכולות:

- ציר זמן שנתי.
- תקופות.
- אבני דרך.
- פרויקטים.
- אירועים.
- תערוכות.
- דד־ליינים.
- תצוגה לפי שכבה/תחום/קבוצה.

## 5.3 Google Calendar Integration

יכולות:

- חיבור יומנים.
- הצגת אירועים.
- סינון לפי calendar.
- יצירת אירועים בעתיד.
- ייבוא/סנכרון.
- הרשאות.

## 5.4 בעלי תפקידים בבית הספר

מודול לניהול תפקידים:

- מנהל/ת.
- רכזים.
- מנטורים.
- יועצת.
- אחראי חדרים.
- אחראי ציוד.
- צוותי תחום.

אפשרות להציג לפי:

- עמוד צוות.
- כרטיס תפקיד.
- מי לפנות אליו בנושא מסוים.

## 5.5 מערכת טפסים חכמה

דרישות:

- Form Builder.
- שדות דינמיים.
- conditional logic.
- חתימה.
- העלאת קבצים.
- שליחת מייל.
- יצירת PDF בעברית.
- שמירה ב־DB.
- הרשאות צפייה.
- export.
- templates לטפסים חוזרים.

PDF בעברית הוא דרישה קריטית:

- RTL אמיתי.
- פונטים עבריים.
- שמירת עימוד.
- חתימה משולבת.
- תמיכה בלוגו/כותרת.

## 5.6 מערכת ניהול פגישות

יכולות:

- availability.
- קביעת פגישה.
- אישור/דחייה.
- חיבור ליומן.
- סוגי פגישות.
- פגישות הורה/תלמיד/מנטור.
- תזכורות.

## 5.7 מערכת ניהול חדרים

יכולות:

- רשימת חדרים.
- זמינות.
- הזמנה.
- מגבלות.
- אישור מנהל.
- ציוד קבוע בחדר.
- תצוגת לו"ז חדר.

## 5.8 מערכת השאלת ציוד

יכולות:

- קטלוג ציוד.
- זמינות.
- השאלה.
- החזרה.
- מצב ציוד.
- אחריות משתמש.
- חתימה בעת השאלה.
- התראות על איחור.

## 5.9 בלוג / עיתון

יכולות:

- כתבות.
- מדורים.
- מערכת עריכה.
- סטטוסים.
- כותבים.
- תגיות.
- ארכיון.
- featured posts.
- newsletter integration.

## 5.10 Newsletter אוטומטי

יכולות:

- יצירת ניוזלטר מתוך פוסטים/אירועים.
- בחירת פריטים ידנית.
- תבניות אימייל.
- preview.
- שליחה לרשימות.
- אינטגרציה עתידית עם ספק מיילים.

## 5.11 פרסום לפייסבוק ואינסטגרם

יכולות עתידיות:

- יצירת social post מתוך פוסט באתר.
- התאמת טקסט קצר.
- תמונה ראשית.
- queue.
- אישור לפני פרסום.
- אינטגרציה עם Meta API.

בשלב ראשון אפשר להסתפק ב־copy/export לפוסט, לפני פרסום אוטומטי אמיתי.

---

## 6. Data Model ראשוני

טבלאות אפשריות:

```text
sites
site_branding
themes
pages
page_versions
content_types
content_items
taxonomies
terms
media_assets
forms
form_submissions
calendar_sources
rooms
equipment_items
equipment_loans
meetings
newsletters
social_posts
users
profiles
roles
permissions
```

### החלטה חשובה

בשלב הראשון לא חייבים לבנות את כל הטבלאות. אבל schema של ה־CMS צריך להיות מתוכנן כך שלא נצטרך לשבור הכול כשנוסיף CPT ותבניות.

---

## 7. הרשאות

דרוש מודל הרשאות הדרגתי.

### תפקידים בסיסיים

- Super Admin.
- Site Admin.
- Editor.
- Author.
- Viewer.

### הרשאות לפי תחום

- עריכת עמודים.
- פרסום.
- ניהול מדיה.
- ניהול CPT.
- ניהול טפסים.
- צפייה בהגשות.
- ניהול חדרים.
- ניהול ציוד.
- ניהול פגישות.
- שינוי branding.
- שינוי theme.

### עקרון אבטחה

- RLS ב־Supabase.
- בדיקות server-side.
- אין service role בצד client.
- אין פעולות remote מסוכנות ללא אישור.

---

## 8. טכנולוגיות יעד

### Core

- Next.js App Router.
- TypeScript strict.
- Tailwind CSS.
- Supabase DB/Auth/Storage.
- Supabase CLI.
- React.

### Editor

- React Grid Layout כניסוי ראשון לגריד.
- dnd-kit לשימושים שאינם grid או לשלב עתידי.
- Zustand או state פנימי מסודר לעורך, לפי הצורך.
- Zod ל־schema validation.

### Rendering

- Server Components ככל האפשר.
- CSS Grid ציבורי.
- CSS variables ל־themes.
- Framer Motion או Motion library רק בשכבת motion מוגדרת, לא בכל מקום באופן אקראי.

### Forms / PDF

- React Hook Form או פתרון דומה.
- Zod validation.
- PDF generation בצד שרת.
- תמיכה בפונטים עבריים.

---

## 9. MVP ראשון

ה־MVP הראשון אינו כולל את כל החזון. הוא צריך להוכיח את השלד.

### MVP Scope

- ריפו חדש.
- Next.js + Supabase + Tailwind.
- Auth בסיסי.
- Admin shell.
- Page table.
- Visual grid editor experimental.
- Internal schema עצמאי.
- 4 widgets:
  - Hero.
  - Rich Text.
  - Image.
  - CTA.
- Public renderer בלי React Grid Layout.
- Branding settings בסיסיים:
  - colors.
  - fonts.
  - logo.
- Theme tokens בסיסיים.
- Draft/Published.
- Preview.

### לא ב־MVP ראשון

- CPT מלא.
- טפסים חכמים.
- חדרים.
- ציוד.
- גאנט.
- Google Calendar.
- social posting.
- newsletter.
- advanced scroll.

הדברים האלה יגיעו אחרי שהעורך, schema וה־renderer יציבים.

---

## 10. הגדרת הצלחה ל־MVP

ה־MVP ייחשב מוצלח כאשר:

- אפשר ליצור עמוד חדש.
- אפשר להוסיף ווידג'טים לגריד.
- אפשר להזיז ולשנות גודל בדסקטופ.
- אפשר לראות preview ציבורי נקי.
- אפשר לשמור ל־Supabase.
- אפשר לפרסם draft.
- האתר הציבורי לא תלוי בספריית editor.
- אפשר להחליף צבעים ופונטים גלובליים.
- הקוד מספיק פשוט כדי שמודלים יוכלו להמשיך לעבוד עליו ללא הסתבכות.

---

## 11. עקרונות פיתוח

- לבנות קטן, אבל עם schema נכון.
- כל פיצ'ר חדש צריך לעבור דרך registry או schema, לא להיכנס כחריגה.
- אין HTML חופשי כמודל תוכן מרכזי.
- אין CSS אקראי בתוך widgets ללא tokens.
- אין הכנסת CMS חיצוני בלי החלטה מפורשת.
- כל שינוי משמעותי מעדכן state docs.
- כל סוכן קורא state לפני עבודה.
- כל סוכן מריץ typecheck/build כשאפשר.

