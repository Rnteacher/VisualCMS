/**
 * X7L-C QA — Accordion container widget (+ Tabs regression on the same page).
 *
 * Pure-helper checks (no DB) + a scratch page with an Accordion widget (nested
 * button) and a Tabs widget, verifying the public preview renders native
 * details/summary accordion markup, accessible tabs, nested content + clickable
 * nested anchors, with no RGL / editor-chrome / runtime markers. Safety: real
 * page counts/previews + assignment count unchanged. Cleans up.
 *
 * Run (dev server on :3000): npx tsx tmp/x7lc-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  addAccordionPanel,
  addNestedWidget,
  collectNestedWidgetIds,
  createDefaultAccordionProps,
  createDefaultTabsProps,
  deepCloneContainerWidgetProps,
  duplicateAccordionPanel,
  removeAccordionPanel,
  renameAccordionPanel,
  setAccordionPanelInitiallyOpen,
} from "@/lib/grid-cms/container-widgets";
import type { AccordionWidgetProps } from "@/lib/grid-cms/schema";

const env: Record<string, string> = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((l) => {
    l = l.trim();
    if (l && !l.startsWith("#")) {
      const p = l.split("=");
      env[p[0].trim()] = p.slice(1).join("=").trim();
    }
  });
const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY!,
);

const EXPECTED = { "home-draft": 5, about: 6, projects: 5, contact: 4 } as const;
const SCRATCH_SLUG = "x7lc-accordion-scratch";
const HEADING_TEXT = "X7L-C QA Accordion כותרת";
const CTA_HREF = "https://example.com/x7lc-panel-cta";
const PANEL1 = "QA Panel One";
const PANEL2 = "QA Panel Two";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function buildAccordionProps(): AccordionWidgetProps {
  let props = createDefaultAccordionProps();
  props = renameAccordionPanel(props, props.panels[0].id, PANEL1);
  props = renameAccordionPanel(props, props.panels[1].id, PANEL2);
  const section0 = props.panels[0].sections[0];
  for (const w of section0.widgets) {
    if (w.type === "heading") (w.props as { text: string }).text = HEADING_TEXT;
    if (w.type === "button") {
      const bp = w.props as { label: string; href: string };
      bp.label = "QA CTA";
      bp.href = CTA_HREF;
    }
  }
  return props;
}

function pureChecks() {
  console.log("=== Pure helper checks ===");
  const props = createDefaultAccordionProps();
  props.panels.length === 2 ? ok("default has two panels") : fail("default panel count");
  props.behavior === "multiple" ? ok("default behavior is multiple") : fail("behavior default");
  props.panels[0].initiallyOpen === true ? ok("first panel initiallyOpen") : fail("first panel not open");
  props.panels.every((p) => p.sections.length === 1) ? ok("each panel one section") : fail("section count");
  props.panels.every((p) => p.sections.every((s) => s.layouts.desktop && s.layouts.tablet && s.layouts.mobile))
    ? ok("nested sections have complete layouts") : fail("incomplete layouts");

  const added = addAccordionPanel(props);
  added.panels.length === 3 ? ok("addAccordionPanel adds a panel") : fail("addAccordionPanel");
  const renamed = renameAccordionPanel(added, added.panels[0].id, "Renamed");
  renamed.panels[0].title === "Renamed" ? ok("renameAccordionPanel works") : fail("rename");
  const dup = duplicateAccordionPanel(renamed, renamed.panels[0].id);
  dup.panels.length === 4 ? ok("duplicateAccordionPanel works") : fail("duplicate");
  const toggled = setAccordionPanelInitiallyOpen(dup, dup.panels[1].id, true);
  toggled.panels[1].initiallyOpen === true ? ok("setAccordionPanelInitiallyOpen works") : fail("initiallyOpen toggle");

  let one = createDefaultAccordionProps();
  while (one.panels.length > 1) one = removeAccordionPanel(one, one.panels[0].id);
  removeAccordionPanel(one, one.panels[0].id).panels.length === 1
    ? ok("cannot delete the last panel") : fail("last panel deletable");

  const sid = props.panels[0].sections[0].id;
  const before = collectNestedWidgetIds(props.panels).length;
  collectNestedWidgetIds(addNestedWidget(props, props.panels[0].id, sid, "accordion" as never).panels).length === before
    ? ok("forbidden nested type (accordion) rejected") : fail("forbidden type added");
  collectNestedWidgetIds(addNestedWidget(props, props.panels[0].id, sid, "icon").panels).length === before + 1
    ? ok("allowed nested type (icon) added") : fail("allowed type not added");

  const clone = deepCloneContainerWidgetProps("accordion", props) as AccordionWidgetProps;
  const origIds = new Set(collectNestedWidgetIds(props.panels));
  collectNestedWidgetIds(clone.panels).every((id) => !origIds.has(id))
    ? ok("deep clone regenerates nested ids (independent)") : fail("deep clone shares ids");
}

async function main() {
  pureChecks();

  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  console.log("=== Create scratch page with Accordion + Tabs ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const accId = uuid();
  const tabsId = uuid();
  const sectionId = uuid();
  const layout = {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          { id: accId, type: "accordion", props: buildAccordionProps() },
          { id: tabsId, type: "tabs", props: createDefaultTabsProps() },
        ],
        layouts: {
          desktop: [
            { widgetId: accId, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
            { widgetId: tabsId, col: 1, row: 9, colSpan: 12, rowSpan: 8 },
          ],
          tablet: [
            { widgetId: accId, col: 1, row: 1, colSpan: 8, rowSpan: 8 },
            { widgetId: tabsId, col: 1, row: 9, colSpan: 8, rowSpan: 8 },
          ],
          mobile: [
            { widgetId: accId, col: 1, row: 1, colSpan: 4, rowSpan: 8 },
            { widgetId: tabsId, col: 1, row: 9, colSpan: 4, rowSpan: 8 },
          ],
        },
      },
    ],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7L-C Accordion Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created with Accordion (two panels) + Tabs");

  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes("<details") ? ok("<details> present") : fail("<details> missing");
  html.includes("<summary") ? ok("<summary> present") : fail("<summary> missing");
  html.includes(PANEL1) && html.includes(PANEL2) ? ok("both accordion panel titles in DOM") : fail("panel titles missing");
  html.includes(HEADING_TEXT) ? ok("nested accordion content (heading) in DOM") : fail("nested content missing");
  html.includes(`href="${CTA_HREF}"`) ? ok("nested accordion button is a clickable anchor") : fail("nested button href missing");
  html.includes('role="tablist"') ? ok("Tabs still works (role=tablist present)") : fail("tabs regression");
  !/pointer-events\s*:\s*none|pointer-events-none/.test(html) ? ok("no pointer-events blocker") : fail("pointer-events blocker");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/EditorAccordionPreview|EditorTabsPreview|data-editor-|outerPreviewHint/.test(html) ? ok("no editor chrome leaked") : fail("editor chrome leaked");
  !/Application error: a server-side exception|__next_error__/.test(html) ? ok("no runtime error markers") : fail("runtime error marker");

  console.log("=== Safety ===");
  const { data: assignsAfter } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  (assignsAfter ?? []).length === assignCountBefore
    ? ok(`no site_layout_assignments created (${assignCountBefore})`) : fail("assignment count changed");
  for (const [slug, exp] of Object.entries(EXPECTED)) {
    const p = (pagesBefore ?? []).find((x) => x.slug === slug);
    const count = p?.layout?.sections?.length ?? 0;
    count === exp ? ok(`${slug} sections=${count}`) : fail(`${slug} sections=${count} expected ${exp}`);
  }
  for (const slug of ["home-draft", "about", "projects", "contact", "component-instance-scratch"]) {
    const r = await fetch(`http://localhost:3000/preview/${slug}`);
    r.status === 200 ? ok(`/preview/${slug} HTTP 200`) : fail(`/preview/${slug} HTTP ${r.status}`);
  }
}

async function cleanup() {
  console.log("=== Cleanup ===");
  if (pageId) {
    const { error } = await sb.from("pages").delete().eq("id", pageId);
    console.log(error ? `  ✗ page cleanup failed: ${error.message}` : "  ✓ scratch page deleted");
  }
}

async function run() {
  try { await main(); } finally { await cleanup(); }
  console.log(problems === 0 ? "\n✓ X7L-C QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
