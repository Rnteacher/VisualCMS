// home-data.jsx — mock content for the Visual CMS home page.
// All strings RTL Hebrew. Each design entry carries the props needed to render
// its mini-preview card and metadata row.

// Quick-create tile catalogue. Each tile previews the *kind* of element
// you'll start building — a full page, a region, a single hero, a CTA, etc.
const CREATE_TILES = [
  {
    id: 'page',     kind: 'page',     name: 'עמוד שלם',
    tag: 'התחלה ריקה', size: '1440 × auto',
    desc: 'דף אינטרנט מלא עם header, hero, אזורים ו-footer.',
    accent: '#4f46e5',
  },
  {
    id: 'section',  kind: 'section',  name: 'אזור',
    tag: 'Section', size: '1440 × 560',
    desc: 'בלוק בודד בתוך עמוד — תוכן, רקע, רוחב מלא.',
    accent: '#0891b2',
  },
  {
    id: 'hero',     kind: 'hero',     name: 'באנר ראשי',
    tag: 'Hero',    size: '1440 × 640',
    desc: 'כותרת גדולה, תת-כותרת, כפתורי קריאה ותמונה.',
    accent: '#db2777',
  },
  {
    id: 'cta',      kind: 'cta',      name: 'קריאה לפעולה',
    tag: 'CTA',     size: '1200 × 320',
    desc: 'בלוק ממוקד אחד עם כפתור אחד ברור.',
    accent: '#ea580c',
  },
  {
    id: 'card',     kind: 'card',     name: 'כרטיס',
    tag: 'Card',    size: '380 × 480',
    desc: 'יחידת תוכן עצמאית — תמונה, כותרת, תיאור.',
    accent: '#16a34a',
  },
  {
    id: 'form',     kind: 'form',     name: 'טופס',
    tag: 'Form',    size: '520 × 580',
    desc: 'יצירת קשר, הרשמה לניוזלטר, אישור הגעה.',
    accent: '#7c3aed',
  },
  {
    id: 'gallery',  kind: 'gallery',  name: 'גלריית תמונות',
    tag: 'Gallery', size: '1200 × 720',
    desc: 'ארבעה עד שניים-עשר פריטים בתצוגת רשת.',
    accent: '#0d9488',
  },
  {
    id: 'nav',      kind: 'nav',      name: 'תפריט ניווט',
    tag: 'Header',  size: '1440 × 88',
    desc: 'שורה עליונה עם לוגו, קישורים, וכפתור.',
    accent: '#475569',
  },
  {
    id: 'footer',   kind: 'footer',   name: 'פוטר',
    tag: 'Footer',  size: '1440 × 320',
    desc: 'עמודות קישורים, פרטי קשר, רשתות חברתיות.',
    accent: '#334155',
  },
  {
    id: 'pricing',  kind: 'pricing',  name: 'טבלת מחירים',
    tag: 'Pricing', size: '1200 × 640',
    desc: 'שלושה מסלולים עם פיצ׳רים והדגשת מומלץ.',
    accent: '#ca8a04',
  },
  {
    id: 'faq',      kind: 'faq',      name: 'שאלות נפוצות',
    tag: 'FAQ',     size: '900 × 540',
    desc: 'אקורדיון של שאלות ותשובות.',
    accent: '#9333ea',
  },
  {
    id: 'blank',    kind: 'blank',    name: 'קומפוננטה ריקה',
    tag: 'Custom',  size: 'מותאם',
    desc: 'התחילי מבד ריק לחלוטין, ללא תבנית.',
    accent: '#52525b',
  },
];

// Mock users for owner avatars
const PEOPLE = {
  me:    { id: 'me',    name: 'יעל כהן',     initials: 'יכ', color: '#6366f1' },
  miri:  { id: 'miri',  name: 'מירי לוי',    initials: 'מל', color: '#db2777' },
  ron:   { id: 'ron',   name: 'רון בן-דוד',  initials: 'רב', color: '#0891b2' },
  einav: { id: 'einav', name: 'עינב מזרחי',  initials: 'עמ', color: '#16a34a' },
  tom:   { id: 'tom',   name: 'תום שחר',     initials: 'תש', color: '#ea580c' },
  noa:   { id: 'noa',   name: 'נועה פרץ',    initials: 'נפ', color: '#7c3aed' },
};

// Projects in the sidebar
const PROJECTS = [
  { id: 'harel',   name: 'אתר ביה״ס הראל', dot: '#6366f1', count: 14 },
  { id: 'miri',    name: 'מאפיית מירי',     dot: '#db2777', count: 6 },
  { id: 'einav',   name: 'סטודיו עינב',     dot: '#16a34a', count: 9 },
  { id: 'taglit',  name: 'תגלית — קמפיין',  dot: '#ea580c', count: 3 },
];

const TEAMS = [
  { id: 'mark',    name: 'צוות שיווק', members: 5 },
  { id: 'design',  name: 'צוות עיצוב', members: 3 },
];

// Designs that show up below. Mix of pages, sections, components.
// `owner: 'me'` => belongs to me. anything else => shared with me.
// `preview` field maps to a small renderer in home-previews.jsx.
const DESIGNS = [
  {
    id: 'd1', name: 'דף הבית — הראל', kind: 'page',     preview: 'page-school',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'לפני 12 דק׳', size: '1440 × 2840',
    starred: true,
  },
  {
    id: 'd2', name: 'באנר רישום לכיתה א׳', kind: 'hero',     preview: 'hero-school',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'אתמול',     size: '1440 × 640',
    starred: false,
  },
  {
    id: 'd3', name: 'טופס יצירת קשר',      kind: 'form',     preview: 'form-contact',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'לפני 3 ימים', size: '520 × 580',
    starred: true,
  },
  {
    id: 'd4', name: 'קריאה לפעולה — יום פתוח', kind: 'cta', preview: 'cta-openday',
    owner: 'miri',  shared: true,
    project: 'אתר ביה״ס הראל',
    edited: 'לפני שעה', size: '1200 × 320',
    starred: false,
  },
  {
    id: 'd5', name: 'כרטיס מורה',           kind: 'card',     preview: 'card-teacher',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'לפני 4 ימים', size: '380 × 480',
    starred: false,
  },
  {
    id: 'd6', name: 'תפריט ניווט עליון',    kind: 'nav',      preview: 'nav-school',
    owner: 'ron',   shared: true,
    project: 'אתר ביה״ס הראל',
    edited: 'לפני 2 ימים', size: '1440 × 88',
    starred: true,
  },
  {
    id: 'd7', name: 'גלריית טקס סיום',      kind: 'gallery',  preview: 'gallery-grad',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'אתמול',     size: '1200 × 720',
    starred: false,
  },
  {
    id: 'd8', name: 'דף עוגות מירי',         kind: 'page',     preview: 'page-bakery',
    owner: 'me',    project: 'מאפיית מירי',
    edited: 'לפני שבוע', size: '1440 × 3200',
    starred: false,
  },
  {
    id: 'd9', name: 'אזור — אודות הסטודיו',  kind: 'section',  preview: 'section-about',
    owner: 'einav', shared: true,
    project: 'סטודיו עינב',
    edited: 'לפני 5 ימים', size: '1440 × 560',
    starred: false,
  },
  {
    id: 'd10', name: 'מחירון שיעורים',       kind: 'pricing',  preview: 'pricing-lessons',
    owner: 'me',    project: 'סטודיו עינב',
    edited: 'לפני 11 ימים', size: '1200 × 640',
    starred: true,
  },
  {
    id: 'd11', name: 'שאלות נפוצות — הורים', kind: 'faq',      preview: 'faq-parents',
    owner: 'tom',   shared: true,
    project: 'אתר ביה״ס הראל',
    edited: 'לפני 3 שעות', size: '900 × 540',
    starred: false,
  },
  {
    id: 'd12', name: 'פוטר אחיד',            kind: 'footer',   preview: 'footer-school',
    owner: 'me',    project: 'אתר ביה״ס הראל',
    edited: 'לפני שבועיים', size: '1440 × 320',
    starred: false,
  },
];

window.CREATE_TILES = CREATE_TILES;
window.PEOPLE = PEOPLE;
window.PROJECTS_SIDEBAR = PROJECTS;
window.TEAMS_SIDEBAR = TEAMS;
window.DESIGNS = DESIGNS;
