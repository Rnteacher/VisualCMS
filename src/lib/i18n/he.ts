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
      createPage: {
        title: "יצירת עמוד חדש",
        note:
          "העמוד ייווצר כטיוטה עם מבנה ברירת מחדל ריק. לאחר היצירה ניתן לערוך מבנה, פרטים ופרסום מתוך מסך העמוד.",
        fields: {
          title: "כותרת העמוד",
          slug: "כתובת",
        },
        create: "צור עמוד",
        creating: "יוצר...",
        created: "העמוד נוצר. מעביר למסך העריכה...",
        createFailed: "יצירת העמוד נכשלה.",
        errors: {
          title_required: "יש להזין כותרת.",
          slug_required: "יש להזין כתובת תקינה.",
          slug_conflict: "הכתובת כבר בשימוש בעמוד אחר.",
          site_not_found: "האתר המקומי לא נמצא.",
          invalid_create_page_payload: "נתוני העמוד אינם תקינים.",
          create_page_failed: "יצירת העמוד נכשלה.",
        },
      },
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
        previewLink: "צפייה בתצוגה ציבורית",
        visualPreviewNote:
          "תצוגה ויזואלית לקריאה בלבד מתוך Layout JSON. עריכה ושמירה עדיין לא יושמו.",
        technicalSaveNote:
          "בדיקה טכנית בלבד: שמירת ה-Layout JSON הנוכחי לאחר נרמול, והחזרת העמוד לסטטוס טיוטה. אין כאן עריכה חופשית.",
        technicalSaveButton: "שמירת ה-layout הנוכחי כטיוטה",
        technicalSaveSaving: "שומר...",
        technicalSaveSuccess: "ה-layout נשמר כטיוטה.",
        technicalSaveFailure: "שמירת ה-layout נכשלה.",
        editorEarlyNote:
          "עורך מבנה ראשוני פעיל. ניתן להוסיף ולהסיר ווידג'טים ולשמור כטיוטה. העורך הגרידי הוויזואלי יגיע בשלב הבא.",
        notFoundTitle: "העמוד לא נמצא",
        notFoundDescription: "לא נמצא עמוד CMS עם המזהה שהתקבל.",
        publishAction: {
          title: "פרסום עמוד",
          publish: "פרסם",
          publishing: "מפרסם...",
          published: "העמוד מפורסם.",
          publishSuccess: "העמוד פורסם בהצלחה.",
          publishFailed: "פרסום העמוד נכשל.",
          alreadyPublished: "כבר פורסם",
          note:
            "פעולה זו מפרסמת את הטיוטה השמורה הנוכחית. שמירה כטיוטה מעדכנת את המבנה ומחזירה את הסטטוס לטיוטה; פרסום משנה רק את הסטטוס לתוכן מפורסם.",
        },
        archiveAction: {
          title: "ארכוב עמוד",
          archive: "העבר לארכיון",
          archiving: "מעביר לארכיון...",
          archived: "העמוד בארכיון.",
          alreadyArchived: "כבר בארכיון",
          archiveSuccess: "העמוד הועבר לארכיון.",
          archiveFailed: "העברת העמוד לארכיון נכשלה.",
          confirmation:
            "להעביר את העמוד לארכיון? העמוד לא יימחק, אך לא יוצג בתצוגה הציבורית.",
          note:
            "ארכוב משנה רק את הסטטוס לארכיון. הרשומה, המבנה, הפרטים והפרסום האחרון נשמרים, אך התצוגה הציבורית לא תציג עמודים שאינם מפורסמים.",
        },
        duplicateAction: {
          title: "שכפול עמוד",
          duplicate: "שכפל עמוד",
          duplicating: "משכפל...",
          duplicated: "העמוד שוכפל. מעביר לעותק החדש...",
          duplicateFailed: "שכפול העמוד נכשל.",
          confirmation: "לשכפל את העמוד לעותק חדש כטיוטה?",
          note:
            "שכפול יוצר עמוד חדש כטיוטה עם אותו מבנה, הגדרות ופרטים. העמוד המקורי לא משתנה והעותק לא מפורסם.",
        },
        metadataEditor: {
          title: "עריכת פרטי עמוד",
          note:
            "שמירת פרטים מעדכנת רק את כותרת העמוד, הכתובת, התיאור ושדות ה-SEO, ומחזירה את הסטטוס לטיוטה. היא לא משנה את מבנה העמוד ולא מפרסמת אותו.",
          fields: {
            title: "כותרת",
            slug: "כתובת",
            description: "תיאור",
            seoTitle: "כותרת SEO",
            seoDescription: "תיאור SEO",
          },
          save: "שמירת פרטים כטיוטה",
          saving: "שומר...",
          saved: "הפרטים נשמרו כטיוטה.",
          saveFailed: "שמירת הפרטים נכשלה.",
          errors: {
            title_required: "יש להזין כותרת.",
            slug_required: "יש להזין כתובת תקינה.",
            slug_conflict: "הכתובת כבר בשימוש בעמוד אחר.",
            invalid_page_id: "מזהה העמוד אינו תקין.",
            invalid_metadata_payload: "נתוני הפרטים אינם תקינים.",
            page_not_found: "העמוד לא נמצא.",
            metadata_update_failed: "שמירת הפרטים נכשלה.",
          },
        },
        structuredEditor: {
          title: "עורך מבנה",
          earlyNote:
            "עורך ראשוני — לא העורך הגרידי הסופי. ניתן להוסיף ולהסיר ווידג'טים ולשמור כטיוטה.",
          createSectionButton: "צור סעיף ראשון",
          addSection: "הוסף סעיף",
          removeSection: "הסר סעיף",
          noSections: "אין סעיפים בעמוד.",
          noWidgets: "אין ווידג'טים בסעיף זה.",
          addWidgetLabel: "הוספת ווידג'ט:",
          removeWidget: "הסר",
          saveDraft: "שמירה כטיוטה",
          saving: "שומר...",
          saved: "נשמר בהצלחה.",
          saveFailed: "שמירה נכשלה.",
          livePreview: "תצוגה מקדימה",
          sectionLabel: "סעיף",
          sectionSettings: {
            title: "הגדרות סעיף",
            maxWidth: "רוחב מרבי",
            background: "רקע",
            paddingY: "ריווח אנכי",
            maxWidthOptions: {
              narrow: "צר",
              normal: "רגיל",
              wide: "רחב",
              full: "מלא",
            },
            backgroundOptions: {
              default: "ברירת מחדל",
              muted: "שקט",
              dark: "כהה",
              brand: "מותג",
            },
            paddingYOptions: {
              none: "ללא",
              sm: "קטן",
              md: "בינוני",
              lg: "גדול",
              xl: "גדול מאוד",
            },
          },
          widgetLabels: {
            hero: "Hero",
            richText: "טקסט עשיר",
            image: "תמונה",
            cta: "קריאה לפעולה",
          },
          widgetEditor: {
            expandLabel: "עריכה",
            collapseLabel: "סגור",
            hero: {
              heading: "כותרת ראשית",
              subheading: "כותרת משנית",
              ctaLabel: "טקסט כפתור",
              ctaHref: "קישור כפתור",
              backgroundImageUrl: "כתובת תמונת רקע (URL)",
              overlayOpacity: "אטימות שכבת כיסוי (0–1)",
            },
            richText: {
              html: "HTML",
              htmlNote:
                "שדה HTML גולמי. תמיכה בעריכה ויזואלית תגיע בהמשך.",
            },
            image: {
              src: "כתובת תמונה (URL)",
              alt: "טקסט חלופי (alt)",
              caption: "כיתוב",
              aspectRatio: "יחס גובה-רוחב",
              objectFit: "התאמת תמונה",
              aspectRatioOptions: {
                auto: "אוטומטי",
                "1/1": "ריבוע (1:1)",
                "4/3": "רחב (4:3)",
                "16/9": "וידאו (16:9)",
                "3/2": "נוף (3:2)",
              },
              objectFitOptions: {
                cover: "מכסה",
                contain: "מכיל",
              },
            },
            cta: {
              heading: "כותרת",
              body: "טקסט",
              buttonLabel: "טקסט כפתור",
              buttonHref: "קישור כפתור",
              align: "יישור",
              alignOptions: {
                start: "התחלה",
                center: "מרכז",
                end: "סוף",
              },
            },
          },
          placementEditor: {
            title: "מיקום ברשת",
            desktopOnlyNote: "עריכת מיקום לתצוגת מחשב בלבד כרגע.",
            col: "עמודה (col)",
            row: "שורה (row)",
            colSpan: "רוחב בעמודות (colSpan)",
            rowSpan: "גובה בשורות (rowSpan)",
          },
        },
        visualEditor: {
          title: "תצוגת עורך ויזואלי ניסיונית",
          readOnlyNote:
            "קנבס ראשוני שמציג את הסעיף הראשון דרך React Grid Layout ואינו מחליף את עורך המבנה.",
          dragResizeNote:
            "קנבס ניסיוני לעריכת מיקום וגודל בכל סעיפי העמוד. השמירה מתבצעת כטיוטה דרך מסלול שמירת המבנה הקיים, והמבנה הפנימי נשאר מקור האמת.",
          allSectionsNote: "העורך הוויזואלי מציג ועורך את כל הסעיפים, בתצוגת מחשב בלבד.",
          firstSectionOnlyNote: "בשלב זה העורך הוויזואלי פועל על הסעיף הראשון בלבד.",
          emptyState: "אין סעיף עם ווידג'טים להצגה בקנבס הוויזואלי.",
          desktopOnlyNote: "תצוגת מחשב בלבד בשלב זה.",
          sectionLabel: "סעיף",
          totalSections: "סך סעיפים",
          totalWidgets: "סך ווידג'טים",
          widgetCount: "מספר ווידג'טים",
          saveDraft: "שמירת הקנבס כטיוטה",
          saving: "שומר...",
          saved: "הקנבס נשמר כטיוטה.",
          saveFailed: "שמירת הקנבס נכשלה.",
        },
        sections: {
          metadata: "פרטים",
          structuredEditor: "עורך מבנה",
          technicalSave: "שמירה טכנית",
          seo: "SEO",
          content: "תוכן",
          visualPreview: "תצוגה ויזואלית",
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
  preview: {
    notFoundTitle: "העמוד לא נמצא",
    notFoundDescription: "לא נמצא עמוד מפורסם בכתובת הזו.",
  },
} as const;
