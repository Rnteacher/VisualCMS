/**
 * X7L-E QA — nested-editing unification is editor-only, so this verifies the
 * PUBLIC rendering of Tabs + Accordion + Gallery is unchanged (regression) and
 * that real Chamama pages/assignments are untouched.
 *
 * Run (dev server on :3000): npx tsx tmp/x7le-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  createDefaultAccordionProps,
  createDefaultTabsProps,
  renameAccordionPanel,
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
const SCRATCH_SLUG = "x7le-unify-scratch";
const HEADING_TEXT = "X7L-E QA Nested כותרת";
const CTA_HREF = "https://example.com/x7le-panel-cta";
const PANEL1 = "X7LE Panel One";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function buildAccordion(): AccordionWidgetProps {
  let props = createDefaultAccordionProps();
  props = renameAccordionPanel(props, props.panels[0].id, PANEL1);
  const s0 = props.panels[0].sections[0];
  for (const w of s0.widgets) {
    if (w.type === "heading") (w.props as { text: string }).text = HEADING_TEXT;
    if (w.type === "button") {
      const bp = w.props as { label: string; href: string };
      bp.label = "QA CTA";
      bp.href = CTA_HREF;
    }
  }
  return props;
}

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  console.log("=== Create scratch page (Tabs + Accordion + Gallery) ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const tabsId = uuid();
  const accId = uuid();
  const galId = uuid();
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
          { id: accId, type: "accordion", props: buildAccordion() },
          { id: galId, type: "gallery", props: { items: [{ id: uuid(), mediaAssetId: null, alt: "", caption: "" }], layout: "grid", columns: 3, gap: "md", aspectRatio: "4:3", showCaptions: false } },
        ],
        layouts: {
          desktop: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
            { widgetId: accId, col: 1, row: 9, colSpan: 12, rowSpan: 8 },
            { widgetId: galId, col: 1, row: 17, colSpan: 12, rowSpan: 5 },
          ],
          tablet: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 8, rowSpan: 8 },
            { widgetId: accId, col: 1, row: 9, colSpan: 8, rowSpan: 8 },
            { widgetId: galId, col: 1, row: 17, colSpan: 8, rowSpan: 5 },
          ],
          mobile: [
            { widgetId: tabsId, col: 1, row: 1, colSpan: 4, rowSpan: 8 },
            { widgetId: accId, col: 1, row: 9, colSpan: 4, rowSpan: 8 },
            { widgetId: galId, col: 1, row: 17, colSpan: 4, rowSpan: 5 },
          ],
        },
      },
    ],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7L-E Unify Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created");

  console.log("=== Public preview (regression — editor-only change) ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes('role="tablist"') ? ok("Tabs render ARIA tabs") : fail("tabs missing");
  html.includes("<details") && html.includes("<summary") ? ok("Accordion renders details/summary") : fail("accordion missing");
  html.includes(PANEL1) ? ok("accordion panel title in DOM") : fail("panel title missing");
  html.includes(HEADING_TEXT) ? ok("nested content in DOM") : fail("nested content missing");
  html.includes(`href="${CTA_HREF}"`) ? ok("nested button is a clickable anchor") : fail("nested anchor missing");
  html.includes('data-widget="gallery"') ? ok("Gallery still renders") : fail("gallery regression");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/TabsNestedPalette|TabsNestedInspector|EditorLeftSidebar|EditorRightInspector|data-editor-/.test(html)
    ? ok("no editor chrome leaked") : fail("editor chrome leaked");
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
  console.log(problems === 0 ? "\n✓ X7L-E QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
