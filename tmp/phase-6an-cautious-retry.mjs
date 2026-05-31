import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const ROOT = process.cwd();
const REPORT_PATH = path.join(ROOT, "tmp", "phase-6an-cautious-retry-report.json");
const BREAKPOINTS = ["desktop", "tablet", "mobile"];
const PLACEMENT_KEYS = ["widgetId", "col", "row", "colSpan", "rowSpan"];
const RAW_RGL_KEYS = new Set(["x", "y", "w", "h"]);

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateSections(sections, label) {
  const errors = [];
  if (!Array.isArray(sections)) {
    return [`${label}: sections must be an array`];
  }

  const sectionIds = new Set();
  const globalWidgetIds = new Set();

  sections.forEach((section, sectionIndex) => {
    const prefix = `${label}.sections[${sectionIndex}]`;
    if (!isObject(section)) {
      errors.push(`${prefix}: section must be an object`);
      return;
    }
    if (typeof section.id !== "string" || !section.id.trim()) {
      errors.push(`${prefix}: section.id must be a non-empty string`);
    } else if (sectionIds.has(section.id)) {
      errors.push(`${prefix}: duplicate section id ${section.id}`);
    } else {
      sectionIds.add(section.id);
    }
    if (section.type !== "gridSection") {
      errors.push(`${prefix}: section.type must be gridSection`);
    }
    if (!isObject(section.settings)) {
      errors.push(`${prefix}: section.settings must be an object`);
    }
    if (!Array.isArray(section.widgets)) {
      errors.push(`${prefix}: section.widgets must be an array`);
    }
    if (!isObject(section.layouts)) {
      errors.push(`${prefix}: section.layouts must be an object`);
    }

    const widgetIds = new Set();
    const widgets = Array.isArray(section.widgets) ? section.widgets : [];
    for (const widget of widgets) {
      const wp = `${prefix}.widgets[${widgets.indexOf(widget)}]`;
      if (!isObject(widget)) {
        errors.push(`${wp}: widget must be an object`);
        continue;
      }
      if (typeof widget.id !== "string" || !widget.id.trim()) {
        errors.push(`${wp}: widget.id must be a non-empty string`);
      } else {
        if (widgetIds.has(widget.id)) errors.push(`${wp}: duplicate widget id in section ${widget.id}`);
        if (globalWidgetIds.has(widget.id)) errors.push(`${wp}: duplicate widget id in layout ${widget.id}`);
        widgetIds.add(widget.id);
        globalWidgetIds.add(widget.id);
      }
      if (typeof widget.type !== "string" || !widget.type.trim()) {
        errors.push(`${wp}: widget.type must be a non-empty string`);
      }
      if (!isObject(widget.props)) {
        errors.push(`${wp}: widget.props must be an object`);
      }
      if (widget.type === "cards") {
        try {
          JSON.stringify(widget.props);
        } catch {
          errors.push(`${wp}: cards widget props must be JSON serializable`);
        }
        if (!Array.isArray(widget.props?.items)) {
          errors.push(`${wp}: cards widget props.items must be an array`);
        }
      }
    }

    for (const bp of BREAKPOINTS) {
      const placements = section.layouts?.[bp];
      if (!Array.isArray(placements)) {
        errors.push(`${prefix}.layouts.${bp}: must be an array`);
        continue;
      }
      const placedWidgetIds = new Set();
      placements.forEach((placement, placementIndex) => {
        const pp = `${prefix}.layouts.${bp}[${placementIndex}]`;
        if (!isObject(placement)) {
          errors.push(`${pp}: placement must be an object`);
          return;
        }
        const keys = Object.keys(placement).sort();
        const expected = [...PLACEMENT_KEYS].sort();
        if (JSON.stringify(keys) !== JSON.stringify(expected)) {
          errors.push(`${pp}: placement keys must be exactly ${PLACEMENT_KEYS.join(",")}`);
        }
        for (const key of keys) {
          if (RAW_RGL_KEYS.has(key)) errors.push(`${pp}: raw RGL key ${key} is not allowed`);
        }
        if (!widgetIds.has(placement.widgetId)) {
          errors.push(`${pp}: placement widgetId ${placement.widgetId} has no matching widget`);
        }
        if (placedWidgetIds.has(placement.widgetId)) {
          errors.push(`${pp}: duplicate placement for widgetId ${placement.widgetId}`);
        }
        placedWidgetIds.add(placement.widgetId);
        for (const key of ["col", "row", "colSpan", "rowSpan"]) {
          if (!Number.isInteger(placement[key]) || placement[key] < 1) {
            errors.push(`${pp}: ${key} must be a positive integer`);
          }
        }
      });
      for (const widgetId of widgetIds) {
        if (!placedWidgetIds.has(widgetId)) {
          errors.push(`${prefix}.layouts.${bp}: widget ${widgetId} has no placement`);
        }
      }
    }
  });

  return errors;
}

function validateLayout(layout, label) {
  if (!isObject(layout)) return [`${label}: layout must be an object`];
  const errors = [];
  if (layout.version !== 1) errors.push(`${label}: layout.version must be 1`);
  errors.push(...validateSections(layout.sections, label));
  return errors;
}

function assertValid(errors, phase) {
  if (errors.length > 0) {
    console.error(`Validation failed before ${phase}:`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
}

let idCounter = 0;
function newId(prefix = "s") {
  idCounter += 1;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}`.slice(0, 18);
}

function cloneSectionsForPatternInsert(sections) {
  return sections.map((section) => {
    const widgetIdMap = new Map(section.widgets.map((widget) => [widget.id, newId("w")]));
    const layouts = {};
    for (const bp of BREAKPOINTS) {
      layouts[bp] = section.layouts[bp].map((placement) => ({
        widgetId: widgetIdMap.get(placement.widgetId) ?? placement.widgetId,
        col: placement.col,
        row: placement.row,
        colSpan: placement.colSpan,
        rowSpan: placement.rowSpan,
      }));
    }
    return {
      ...section,
      id: newId("sec"),
      settings: { ...section.settings },
      layouts,
      widgets: section.widgets.map((widget) => ({
        ...widget,
        id: widgetIdMap.get(widget.id),
        props: JSON.parse(JSON.stringify(widget.props)),
      })),
    };
  });
}

function cardsSection({ sectionId, widgetId, settings, title, intro, columns, items }) {
  return {
    id: sectionId,
    type: "gridSection",
    settings,
    layouts: {
      desktop: [{ widgetId, col: 1, row: 1, colSpan: 12, rowSpan: 8 }],
      tablet: [{ widgetId, col: 1, row: 1, colSpan: 8, rowSpan: 10 }],
      mobile: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 14 }],
    },
    widgets: [
      {
        id: widgetId,
        type: "cards",
        props: {
          title,
          intro,
          columns,
          items,
        },
      },
    ],
  };
}

const learningSection = cardsSection({
  sectionId: "pattern_cards_learning_areas",
  widgetId: "widget_cards_learning_areas",
  settings: { maxWidth: "wide", background: "muted", paddingY: "xl" },
  title: "תחומי עשייה",
  intro: "כמה מהמרחבים שבהם חניכים הופכים רעיונות לפרויקטים אמיתיים.",
  columns: 4,
  items: [
    { title: "הפקה וקולנוע", text: "יצירה קולנועית, צילום, עריכה, סאונד, בימוי והפקה — דרך פרויקטים אמיתיים." },
    { title: "מייקרס ויצירה", text: "בנייה, עיצוב, ניסוי, פתרון בעיות ופיתוח רעיונות דרך עשייה בידיים." },
    { title: "טכנולוגיה והייטק", text: "למידה עצמאית של קוד, כלים דיגיטליים, מערכות, משחקים ופרויקטים טכנולוגיים." },
    { title: "יזמות ופרויקטים", text: "מהרעיון הראשון ועד תוצר שאפשר להציג, לבדוק, לשפר ולשתף." },
  ],
});

const teamSection = cardsSection({
  sectionId: "pattern_cards_team_mentoring",
  widgetId: "widget_cards_team_mentoring",
  settings: { maxWidth: "normal", background: "default", paddingY: "xl" },
  title: "צוות ומנטורינג",
  intro: "איך הצוות מחזיק חופש, ליווי ומסגרת בתהליך הלמידה.",
  columns: 3,
  items: [
    { title: "מנטורינג אישי", text: "ליווי מתמשך שמחזיק את התהליך, שואל שאלות, ועוזר לכל חניך לבנות דרך." },
    { title: "מאסטרים מקצועיים", text: "אנשי צוות שמחזיקים תחומי ידע, פרויקטים, סדנאות והזדמנויות למידה." },
    { title: "מסגרת שמאפשרת חופש", text: "ככל שיש יותר חופש לחניכים, הצוות מחזיק יותר בהירות, אחריות וסדר." },
  ],
});

const patternSpecs = [
  {
    name: "תחומי עשייה — כרטיסיות",
    category: "cards",
    description: "כרטיסיות המציגות תחומי עשייה ולמידה מרכזיים בחממה",
    sections: [learningSection],
    sortOrder: 60,
  },
  {
    name: "צוות ומנטורינג — כרטיסיות",
    category: "cards",
    description: "כרטיסיות המסבירות את תפקידי הצוות, המנטורינג והמסגרת בחממה",
    sections: [teamSection],
    sortOrder: 61,
  },
];

function findCardsSectionIndex(layout, title) {
  return layout.sections.findIndex((section) =>
    section.widgets?.some((widget) => widget.type === "cards" && widget.props?.title === title),
  );
}

function upsertSection(layout, sourceSection, title, insertAfterIndex) {
  const [clone] = cloneSectionsForPatternInsert([sourceSection]);
  const existingIndex = findCardsSectionIndex(layout, title);
  const sections = [...layout.sections];
  if (existingIndex >= 0) {
    sections[existingIndex] = clone;
  } else {
    sections.splice(Math.min(insertAfterIndex + 1, sections.length), 0, clone);
  }
  return { version: 1, sections };
}

async function requireSingle(query, label) {
  const { data, error } = await query;
  if (error) throw new Error(`${label}: ${error.message}`);
  if (!data) throw new Error(`${label}: not found`);
  return data;
}

async function upsertPattern(supabase, siteId, spec) {
  const { data: activeRows, error: listError } = await supabase
    .from("section_patterns")
    .select("id,name,description,category,section_json,is_archived")
    .eq("site_id", siteId)
    .eq("name", spec.name)
    .eq("is_archived", false);
  if (listError) throw new Error(`list active pattern ${spec.name}: ${listError.message}`);
  if (activeRows.length > 1) {
    throw new Error(`Ambiguous active patterns for ${spec.name}: ${activeRows.map((row) => row.id).join(", ")}`);
  }

  let patternId;
  if (activeRows.length === 1) {
    const existingErrors = validateSections(activeRows[0].section_json, `active pattern ${spec.name}`);
    assertValid(existingErrors, `updating active pattern ${spec.name}`);
    const { data, error } = await supabase
      .from("section_patterns")
      .update({
        description: spec.description,
        category: spec.category,
        section_json: spec.sections,
        sort_order: spec.sortOrder,
      })
      .eq("id", activeRows[0].id)
      .select("id")
      .single();
    if (error) throw new Error(`update pattern ${spec.name}: ${error.message}`);
    patternId = data.id;
  } else {
    const { data, error } = await supabase
      .from("section_patterns")
      .insert({
        site_id: siteId,
        name: spec.name,
        description: spec.description,
        category: spec.category,
        section_json: spec.sections,
        is_archived: false,
        sort_order: spec.sortOrder,
      })
      .select("id")
      .single();
    if (error) throw new Error(`insert pattern ${spec.name}: ${error.message}`);
    patternId = data.id;
  }

  const row = await requireSingle(
    supabase
      .from("section_patterns")
      .select("id,name,description,category,section_json,is_archived")
      .eq("id", patternId)
      .single(),
    `read pattern ${spec.name}`,
  );
  assertValid(validateSections(row.section_json, `readback pattern ${spec.name}`), `readback pattern ${spec.name}`);
  return row;
}

async function fetchPreview(slug, requiredTexts, options = {}) {
  const url = `http://localhost:3000/preview/${slug}`;
  const response = await fetch(url);
  const html = await response.text();
  const errors = [];
  if (response.status !== 200) errors.push(`${slug}: expected HTTP 200, got ${response.status}`);
  for (const text of requiredTexts) {
    if (!html.includes(text)) errors.push(`${slug}: missing text ${text}`);
  }
  if (options.nav && !html.includes("<nav")) errors.push(`${slug}: missing <nav`);
  if (options.footerText && !html.includes(options.footerText)) {
    errors.push(`${slug}: missing footer text ${options.footerText}`);
  }
  if (options.anchors) {
    for (const anchor of options.anchors) {
      if (!html.includes(`id="${anchor}"`)) errors.push(`${slug}: missing anchor ${anchor}`);
    }
  }
  if (html.includes("react-grid-layout")) errors.push(`${slug}: contains react-grid-layout`);
  if (html.includes("Cannot read properties of undefined")) errors.push(`${slug}: contains runtime crash marker`);
  if (html.includes("Grid section is missing complete breakpoint layouts")) errors.push(`${slug}: contains layout guard marker`);
  return { slug, status: response.status, bytes: html.length, errors };
}

async function main() {
  loadEnvLocal();
  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });

  const initialErrors = [
    ...validateSections([learningSection], "learning source"),
    ...validateSections([teamSection], "team source"),
  ];
  assertValid(initialErrors, "any DB write");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) throw new Error("Missing Supabase environment");
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const site = await requireSingle(
    supabase.from("sites").select("id,slug").eq("slug", "local-site").single(),
    "site local-site",
  );

  const patterns = [];
  for (const spec of patternSpecs) {
    patterns.push(await upsertPattern(supabase, site.id, spec));
  }

  const scratchClones = cloneSectionsForPatternInsert([learningSection, teamSection]);
  assertValid(validateSections(scratchClones, "scratch cloned sections"), "scratch write");
  const scratchLayout = { version: 1, sections: scratchClones };
  assertValid(validateLayout(scratchLayout, "scratch layout"), "scratch write");

  const existingScratch = await supabase
    .from("pages")
    .select("id,slug,title,layout,status")
    .eq("site_id", site.id)
    .eq("slug", "cards-retry-scratch")
    .maybeSingle();
  if (existingScratch.error) throw new Error(`read scratch: ${existingScratch.error.message}`);

  let scratchPage;
  if (existingScratch.data) {
    scratchPage = await requireSingle(
      supabase
        .from("pages")
        .update({
          title: "Cards Retry Scratch",
          layout: scratchLayout,
          status: "published",
          published_at: new Date().toISOString(),
        })
        .eq("id", existingScratch.data.id)
        .select("id,slug,title,layout,status")
        .single(),
      "update scratch",
    );
  } else {
    scratchPage = await requireSingle(
      supabase
        .from("pages")
        .insert({
          site_id: site.id,
          title: "Cards Retry Scratch",
          slug: "cards-retry-scratch",
          status: "published",
          page_kind: "standard",
          description: "Temporary QA page for Phase 6AN cards retry",
          layout: scratchLayout,
          published_at: new Date().toISOString(),
        })
        .select("id,slug,title,layout,status")
        .single(),
      "insert scratch",
    );
  }
  assertValid(validateLayout(scratchPage.layout, "scratch readback"), "real page writes");

  const scratchPreview = await fetchPreview("cards-retry-scratch", [
    "הפקה וקולנוע",
    "מנטורינג אישי",
    "מסגרת שמאפשרת חופש",
  ]);
  assertValid(scratchPreview.errors, "real page writes");

  const pages = {};
  for (const slug of ["home-draft", "about"]) {
    pages[slug] = await requireSingle(
      supabase
        .from("pages")
        .select("id,slug,title,layout,status")
        .eq("site_id", site.id)
        .eq("slug", slug)
        .single(),
      `page ${slug}`,
    );
    assertValid(validateLayout(pages[slug].layout, `${slug} before`), `${slug} write`);
  }

  const homeLayout = upsertSection(pages["home-draft"].layout, learningSection, "תחומי עשייה", 3);
  assertValid(validateLayout(homeLayout, "home-draft after cards"), "home-draft write");
  const aboutLayout = upsertSection(pages.about.layout, teamSection, "צוות ומנטורינג", 4);
  assertValid(validateLayout(aboutLayout, "about after cards"), "about write");

  const updatedHome = await requireSingle(
    supabase
      .from("pages")
      .update({ layout: homeLayout, status: "published", published_at: new Date().toISOString() })
      .eq("id", pages["home-draft"].id)
      .select("id,slug,title,layout,status")
      .single(),
    "update home-draft",
  );
  const updatedAbout = await requireSingle(
    supabase
      .from("pages")
      .update({ layout: aboutLayout, status: "published", published_at: new Date().toISOString() })
      .eq("id", pages.about.id)
      .select("id,slug,title,layout,status")
      .single(),
    "update about",
  );
  assertValid(validateLayout(updatedHome.layout, "home-draft readback"), "post-write QA");
  assertValid(validateLayout(updatedAbout.layout, "about readback"), "post-write QA");

  const previews = [
    scratchPreview,
    await fetchPreview("home-draft", ["הפקה וקולנוע", "מייקרס ויצירה", "טכנולוגיה והייטק"], {
      nav: true,
      footerText: "info@chamama.org",
      anchors: ["manifesto", "projects", "contact"],
    }),
    await fetchPreview("about", ["מנטורינג אישי", "מאסטרים מקצועיים", "מסגרת שמאפשרת חופש"], {
      nav: true,
      footerText: "info@chamama.org",
      anchors: ["manifesto", "projects", "contact"],
    }),
  ];
  assertValid(previews.flatMap((preview) => preview.errors), "completion");

  const report = {
    ok: true,
    timestamp: new Date().toISOString(),
    patterns: patterns.map((pattern) => ({ id: pattern.id, name: pattern.name, category: pattern.category })),
    scratch: { id: scratchPage.id, slug: scratchPage.slug, sections: scratchPage.layout.sections.length },
    pages: {
      "home-draft": { id: updatedHome.id, sections: updatedHome.layout.sections.length },
      about: { id: updatedAbout.id, sections: updatedAbout.layout.sections.length },
    },
    previews: previews.map(({ slug, status, bytes }) => ({ slug, status, bytes })),
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
