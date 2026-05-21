export const he = {
  common: {
    appName: "Grid CMS",
    emptyValue: "—",
    google: "Google",
    layoutJson: "Layout JSON",
  },
  auth: {
    login: {
      title: "כניסה לאזור ניהול",
      description: "גישה מותרת למנהלים מורשים בלבד.",
      noSignup:
        "אין אפשרות להירשם. רק מנהלים מורשים מראש יכולים להתחבר.",
      googleButton: "כניסה עם Google",
      googleLoading: "מתחבר...",
      googleError: "שגיאה בהתחברות עם Google. נסה שוב.",
    },
    logout: {
      button: "יציאה",
      loading: "מתנתק...",
    },
  },
  admin: {
    shell: {
      title: "אזור ניהול",
      developmentLabel:
        "אזור ניהול ראשוני בפיתוח. חלק מהיכולות עדיין אינן זמינות.",
    },
    nav: {
      dashboard: "לוח בקרה",
      pages: "עמודים",
      content: "תוכן",
      design: "עיצוב",
      settings: "הגדרות",
    },
    dashboard: {
      eyebrow: "לוח בקרה",
      title: "ניהול Grid CMS",
      description:
        "זהו שלד ראשוני לאזור הניהול. הוא מציג את אזורי העבודה המתוכננים בלי עורך ויזואלי ובלי מנגנון התחברות פעיל.",
      cards: {
        pages: {
          title: "עמודים",
          description:
            "ניהול עמודי האתר, סטטוסים וטיוטות יתווסף בשלבים הבאים.",
        },
        contentTypes: {
          title: "סוגי תוכן",
          description:
            "הגדרת מודלי תוכן דינמיים תיבנה אחרי יציבות בסיס ה-CMS.",
        },
        themes: {
          title: "ערכות עיצוב",
          description:
            "ניהול צבעים, טיפוגרפיה ותבניות עיצוב יתווסף בהמשך.",
        },
        media: {
          title: "מדיה",
          description:
            "ספריית קבצים ותמונות תחובר ל-Supabase Storage בהמשך.",
        },
      },
    },
    status: {
      title: "סטטוס מערכת",
      supabaseLocalConnected: "Supabase local connected",
      cmsSchemaExists: "CMS schema exists",
      visualEditorNotImplemented: "Visual editor not implemented yet",
    },
    pages: {
      eyebrow: "ניהול תוכן",
      title: "עמודים",
      description:
        "רשימת עמודי האתר מתוך Supabase local. בשלב הזה התצוגה לקריאה בלבד: אין עדיין יצירה, עריכה, שכפול, מחיקה או עורך ויזואלי.",
      newPageButton: "עמוד חדש",
      createNotImplemented: "יצירת עמודים עדיין לא יושמה.",
      emptyTitle: "לא נמצאו עמודים",
      emptyDescription:
        "לא קיימים עמודים לאתר המקומי, או שהאתר הפעיל לא נמצא.",
      columns: {
        title: "כותרת",
        slug: "כתובת",
        status: "סטטוס",
        pageKind: "סוג עמוד",
        updatedAt: "עודכן לאחרונה",
        publishedAt: "פורסם",
      },
      statusLabels: {
        published: "פורסם",
        draft: "טיוטה",
        archived: "בארכיון",
      },
      pageKindLabels: {
        standard: "רגיל",
        template_single: "תבנית יחיד",
        template_listing: "תבנית רשימה",
        template_archive: "תבנית ארכיון",
        system: "מערכתי",
      },
      detail: {
        backToList: "חזרה לעמודים",
        eyebrow: "פרטי עמוד",
        readOnlyNotice:
          "תצוגה לקריאה בלבד. עריכת עמודים והעורך הוויזואלי עדיין לא יושמו.",
        editDisabled: "עריכה לא זמינה",
        notFoundTitle: "העמוד לא נמצא",
        notFoundDescription: "לא נמצא עמוד CMS עם המזהה שהתקבל.",
        sections: {
          metadata: "פרטים",
          seo: "SEO",
          content: "תוכן",
          layoutJson: "Layout JSON",
          settingsJson: "Settings JSON",
        },
        fields: {
          id: "ID",
          siteId: "Site ID",
          themeId: "Theme ID",
          slug: "כתובת",
          status: "סטטוס",
          pageKind: "סוג עמוד",
          createdAt: "נוצר",
          updatedAt: "עודכן לאחרונה",
          publishedAt: "פורסם",
          description: "תיאור",
          seoTitle: "כותרת SEO",
          seoDescription: "תיאור SEO",
        },
      },
    },
    placeholders: {
      content: {
        eyebrow: "תוכן",
        title: "סוגי תוכן",
        description:
          "כאן ינוהלו בעתיד סוגי תוכן דינמיים, שדות ורשומות תוכן. המימוש יגיע רק אחרי ייצוב שכבת העמודים, הרנדרר והעורך.",
      },
      design: {
        eyebrow: "עיצוב",
        title: "ערכות עיצוב",
        description:
          "כאן יוגדרו בהמשך צבעים, טיפוגרפיה, תבניות ורכיבי מיתוג. כרגע אין חיבור להגדרות עיצוב או לעורך גריד.",
      },
      settings: {
        eyebrow: "הגדרות",
        title: "הגדרות מערכת",
        description:
          "כאן ירוכזו בעתיד הגדרות אתר, הרשאות, חיבורי אחסון והעדפות מערכת. בשלב זה אין שינויי תצורה מתוך הממשק.",
      },
    },
  },
  errors: {
    authFailed: "ההתחברות נכשלה. נסה שוב.",
    missingCode: "לא התקבל קוד אימות. נסה שוב.",
    configError: "שגיאת הגדרות מערכת. פנה למנהל.",
    unknown: "שגיאה לא ידועה.",
  },
  debug: {
    title: "דף בדיקה — Grid CMS Platform",
    siteHeading: "אתר",
    pageHeading: "עמוד",
    found: "נמצא:",
    siteMissing: 'אתר "local-site" לא נמצא',
    pageMissing: 'עמוד "home" לא נמצא',
    status: "סטטוס",
    pageKind: "סוג",
  },
} as const;
