/**
 * X7L-D QA — Container Widgets polish: section-pattern insert dedup, Tabs +
 * Accordion coexistence, two single-behavior accordions on one page (no
 * cross-control), public rendering safety, and real-page safety.
 *
 * Run (dev server on :3000): npx tsx tmp/x7ld-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  collectNestedWidgetIds,
  createDefaultAccordionProps,
  createDefaultTabsProps,
  renameAccordionPanel,
  setAccordionBehavior,
} from "@/lib/grid-cms/container-widgets";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import type {
  AccordionWidgetProps,
  GridSection,
} from "@/lib/grid-cms/schema";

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
const SCRATCH_SLUG = "x7ld-container-scratch";
const HEADING_TEXT = "X7L-D QA Accordion כותרת";
const CTA_HREF = "https://example.com/x7ld-panel-cta";
const ACC1_P1 = "X7LD Acc1 Panel One";
const ACC2_P1 = "X7LD Acc2 Panel One";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function nestedIdsOfSections(sections: GridSection[]): string[] {
  const ids: string[] = [];
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type === "tabs" || widget.type === "accordion") {
        for (const panel of (widget.props as AccordionWidgetProps).panels) {
          ids.push(panel.id);
          for (const s of panel.sections) {
            ids.push(s.id);
            for (const w of s.widgets) ids.push(w.id);
          }
        }
      }
    }
  }
  return ids;
}

function buildAccordion(behavior: "single" | "multiple", firstTitle: string): AccordionWidgetProps {
  let props = createDefaultAccordionProps();
  props = setAccordionBehavior(props, behavior);
  props = renameAccordionPanel(props, props.panels[0].id, firstTitle);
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
  console.log("=== Pure checks: section-pattern container dedup ===");
  // A pattern section holding both container widgets.
  const tabsId = uuid();
  const accId = uuid();
  const pattern: GridSection[] = [
    {
      id: uuid(),
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      layouts: {
        desktop: [
          { widgetId: tabsId, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
          { widgetId: accId, col: 1, row: 9, colSpan: 12, rowSpan: 8 },
        ],
      },
      widgets: [
        { id: tabsId, type: "tabs", props: createDefaultTabsProps() },
        { id: accId, type: "accordion", props: createDefaultAccordionProps() },
      ],
    },
  ];
  const srcNested = new Set(nestedIdsOfSections(pattern));
  const a = cloneSectionsForPatternInsert(pattern);
  const b = cloneSectionsForPatternInsert(pattern);
  const aIds = nestedIdsOfSections(a);
  const bIds = nestedIdsOfSections(b);
  aIds.length > 0 && aIds.every((id) => !srcNested.has(id))
    ? ok("insert A regenerates all nested ids (none from source)") : fail("insert A shares source ids");
  const aSet = new Set(aIds);
  bIds.every((id) => !aSet.has(id))
    ? ok("two inserts of the same pattern share no nested ids") : fail("two inserts collide");
  new Set(aIds).size === aIds.length
    ? ok("insert A nested ids internally unique") : fail("insert A has dup ids");
  JSON.stringify(nestedIdsOfSections(pattern)) === JSON.stringify([...srcNested])
    ? ok("source pattern not mutated") : fail("source mutated");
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

  console.log("=== Create scratch page: Tabs + 2 single-accordions ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const tabsId = uuid();
  const acc1Id = uuid();
  const acc2Id = uuid();
  const sectionId = uuid();
  const layout = {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          { id: tabsId, type: "tabs", props: createDefaultTabsProps() },
          { id: acc1Id, type: "accordion", props: buildAccordion("single", ACC1_P1) },
          { id: acc2Id, type: "accordion", props: buildAccordion("single", ACC2_P1) },
        ],
        layouts: {
          desktop: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
            { widgetId: acc1Id, col: 1, row: 9, colSpan: 12, rowSpan: 8 },
            { widgetId: acc2Id, col: 1, row: 17, colSpan: 12, rowSpan: 8 },
          ],
          tablet: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 8, rowSpan: 8 },
            { widgetId: acc1Id, col: 1, row: 9, colSpan: 8, rowSpan: 8 },
            { widgetId: acc2Id, col: 1, row: 17, colSpan: 8, rowSpan: 8 },
          ],
          mobile: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 4, rowSpan: 8 },
            { widgetId: acc1Id, col: 1, row: 9, colSpan: 4, rowSpan: 8 },
            { widgetId: acc2Id, col: 1, row: 17, colSpan: 4, rowSpan: 8 },
          ],
        },
      },
    ],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7L-D Container Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created (Tabs + two single-behavior accordions)");

  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes('role="tablist"') ? ok("Tabs renders (role=tablist)") : fail("tabs missing");
  (html.match(/<details/g) ?? []).length >= 4 ? ok("both accordions render <details> (>=4 panels)") : fail("details count low");
  html.includes("<summary") ? ok("<summary> present") : fail("<summary> missing");
  html.includes(ACC1_P1) && html.includes(ACC2_P1) ? ok("both accordion panel titles in DOM") : fail("panel titles missing");
  html.includes(HEADING_TEXT) ? ok("nested accordion content in DOM") : fail("nested content missing");
  html.includes(`href="${CTA_HREF}"`) ? ok("nested accordion button is a clickable anchor") : fail("nested button href missing");

  // Two single-behavior accordions must use DISTINCT details name groups.
  const names = Array.from(html.matchAll(/name="([^"]+)"/g)).map((m) => m[1]);
  const accNames = Array.from(new Set(names.filter((n) => n.startsWith("accordion-"))));
  accNames.length >= 2
    ? ok(`two single accordions use distinct group names (${accNames.length})`)
    : fail(`expected >=2 distinct accordion group names, got ${accNames.length}`);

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
  // Sanity: collectNestedWidgetIds still works across the live layout's accordions.
  const acc1Nested = collectNestedWidgetIds((buildAccordion("single", "x")).panels);
  acc1Nested.length > 0 ? ok("collectNestedWidgetIds returns nested ids") : fail("collectNestedWidgetIds empty");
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
  console.log(problems === 0 ? "\n✓ X7L-D QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
