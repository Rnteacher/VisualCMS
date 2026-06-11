// Shared data: widget catalog (RTL Hebrew) + school site sections.

const WIDGET_CATEGORIES = [
  {
    id: 'basic', name: 'בסיסי', defaultOpen: true,
    items: [
      { id: 'heading',  name: 'כותרת',   icon: 'WHeading' },
      { id: 'text',     name: 'פסקה',    icon: 'WText' },
      { id: 'button',   name: 'כפתור',   icon: 'WButton' },
      { id: 'image',    name: 'תמונה',   icon: 'WImage' },
      { id: 'icon',     name: 'אייקון',  icon: 'WIcon' },
      { id: 'spacer',   name: 'מרווח',   icon: 'WSpacer' },
      { id: 'divider',  name: 'מפריד',   icon: 'WDivider' },
    ],
  },
  {
    id: 'media', name: 'מדיה', defaultOpen: true,
    items: [
      { id: 'video',    name: 'וידאו',           icon: 'WVideo' },
      { id: 'gallery',  name: 'גלריה',           icon: 'WGallery' },
      { id: 'slider',   name: 'סליידר',          icon: 'WSlider' },
      { id: 'carousel', name: 'קרוסלה',          icon: 'WSlider' },
    ],
  },
  {
    id: 'general', name: 'כללי', defaultOpen: false,
    items: [
      { id: 'tabs',      name: 'טאבים',          icon: 'WTabs' },
      { id: 'accordion', name: 'אקורדיון',       icon: 'WAccordion' },
      { id: 'map',       name: 'מפה',            icon: 'WMap' },
      { id: 'list',      name: 'רשימת אייקונים', icon: 'WList' },
    ],
  },
  {
    id: 'form', name: 'טפסים', defaultOpen: false,
    items: [
      { id: 'form',      name: 'טופס יצירת קשר', icon: 'WForm' },
      { id: 'input',     name: 'שדה טקסט',       icon: 'WText' },
      { id: 'submit',    name: 'כפתור שליחה',    icon: 'WButton' },
    ],
  },
  {
    id: 'social', name: 'חברתי', defaultOpen: false,
    items: [
      { id: 'facebook',  name: 'Facebook',  icon: 'WSocial' },
      { id: 'instagram', name: 'Instagram', icon: 'WSocial' },
      { id: 'youtube',   name: 'YouTube',   icon: 'WVideo' },
    ],
  },
  {
    id: 'advanced', name: 'מתקדם', defaultOpen: false,
    items: [
      { id: 'html',      name: 'HTML מותאם', icon: 'WCode' },
      { id: 'shortcode', name: 'Shortcode',  icon: 'WCode' },
    ],
  },
];

// School site: each section has a hero / content / etc. Section thumbnails
// in the bottom dock list these.
const SCHOOL_SECTIONS = [
  { id: 'hero',     name: 'באנר ראשי',     kind: 'hero' },
  { id: 'about',    name: 'אודות',         kind: 'about' },
  { id: 'programs', name: 'תוכניות לימוד', kind: 'programs' },
  { id: 'news',     name: 'חדשות ואירועים', kind: 'news' },
  { id: 'staff',    name: 'צוות המורים',   kind: 'staff' },
  { id: 'contact',  name: 'יצירת קשר',     kind: 'contact' },
];

const PAGES = [
  { id: 'home', name: 'דף הבית', active: true },
  { id: 'about', name: 'אודות', active: false },
  { id: 'programs', name: 'תוכניות', active: false },
  { id: 'news', name: 'חדשות', active: false },
  { id: 'contact', name: 'צור קשר', active: false },
];

window.WIDGET_CATEGORIES = WIDGET_CATEGORIES;
window.SCHOOL_SECTIONS = SCHOOL_SECTIONS;
window.PAGES = PAGES;
