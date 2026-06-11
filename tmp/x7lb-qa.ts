/**
 * X7L-B QA — Tabs container widget.
 *
 * Pure-helper checks (no DB) + a scratch page with a Tabs widget whose nested
 * panel contains an interactive button, verifying the public preview renders an
 * accessible ARIA tabs interface with all panel content in the DOM, a clickable
 * nested anchor, and no RGL / editor-chrome / runtime markers. Safety: real page
 * counts/previews + assignment count unchanged. Cleans up.
 *
 * Run (dev server on :3000): npx tsx tmp/x7lb-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  addNestedWidget,
  addTabsPanel,
  collectNestedWidgetIds,
  createDefaultTabsProps,
  deepCloneContainerWidgetProps,
  duplicateTabsPanel,
  removeTabsPanel,
  renameTabsPanel,
} from "@/lib/grid-cms/container-widgets";
import type { TabsWidgetProps } from "@/lib/grid-cms/schema";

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
const SCRATCH_SLUG = "x7lb-tabs-scratch";
const HEADING_TEXT = "X7L-B QA Tabs כותרת";
const CTA_HREF = "https://example.com/x7lb-tab-cta";
const TAB1 = "QA Tab One";
const TAB2 = "QA Tab Two";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function buildTabsProps(): TabsWidgetProps {
  let props = createDefaultTabsProps();
  props = renameTabsPanel(props, props.panels[0].id, TAB1);
  props = renameTabsPanel(props, props.panels[1].id, TAB2);
  // Set a marker heading + interactive button href on panel 0.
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
  const props = createDefaultTabsProps();
  props.panels.length === 2 ? ok("default has two panels") : fail("default panel count");
  props.panels.every((p) => p.sections.length === 1)
    ? ok("each panel has one section") : fail("panel section count");
  props.panels.every((p) =>
    p.sections.every((s) => s.layouts.desktop && s.layouts.tablet && s.layouts.mobile),
  )
    ? ok("nested sections have complete desktop/tablet/mobile layouts")
    : fail("incomplete nested layouts");

  const added = addTabsPanel(props);
  added.panels.length === 3 ? ok("addTabsPanel adds a panel") : fail("addTabsPanel");
  const renamed = renameTabsPanel(added, added.panels[0].id, "Renamed");
  renamed.panels[0].title === "Renamed" ? ok("renameTabsPanel works") : fail("renameTabsPanel");
  const dup = duplicateTabsPanel(renamed, renamed.panels[0].id);
  dup.panels.length === 4 ? ok("duplicateTabsPanel works") : fail("duplicateTabsPanel");

  // cannot delete last
  let one = createDefaultTabsProps();
  while (one.panels.length > 1) one = removeTabsPanel(one, one.panels[0].id);
  const stillOne = removeTabsPanel(one, one.panels[0].id);
  stillOne.panels.length === 1 ? ok("cannot delete the last panel") : fail("last panel deletable");

  // forbidden nested type rejected
  const sid = props.panels[0].sections[0].id;
  const before = collectNestedWidgetIds(props.panels).length;
  const blocked = addNestedWidget(props, props.panels[0].id, sid, "tabs" as never);
  collectNestedWidgetIds(blocked.panels).length === before
    ? ok("forbidden nested widget type (tabs) rejected") : fail("forbidden type added");
  const allowedAdd = addNestedWidget(props, props.panels[0].id, sid, "icon");
  collectNestedWidgetIds(allowedAdd.panels).length === before + 1
    ? ok("allowed nested widget type (icon) added") : fail("allowed type not added");

  // deep clone independence
  const clone = deepCloneContainerWidgetProps("tabs", props) as TabsWidgetProps;
  const origIds = new Set(collectNestedWidgetIds(props.panels));
  collectNestedWidgetIds(clone.panels).every((id) => !origIds.has(id))
    ? ok("deep clone regenerates nested widget ids (independent)") : fail("deep clone shares ids");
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

  console.log("=== Create scratch page with Tabs ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const widgetId = uuid();
  const sectionId = uuid();
  const pl = () => ({ widgetId, col: 1, row: 1, colSpan: 12, rowSpan: 8 });
  const layout = {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [{ id: widgetId, type: "tabs", props: buildTabsProps() }],
        layouts: { desktop: [pl()], tablet: [pl()], mobile: [pl()] },
      },
    ],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7L-B Tabs Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created with one Tabs widget (two panels)");

  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes('role="tablist"') ? ok("role=tablist present") : fail("tablist missing");
  (html.match(/role="tab"/g) ?? []).length >= 2 ? ok("role=tab present (>=2)") : fail("tabs missing");
  html.includes('role="tabpanel"') ? ok("role=tabpanel present") : fail("tabpanel missing");
  html.includes("aria-selected") ? ok("aria-selected present") : fail("aria-selected missing");
  html.includes("aria-controls") && html.includes("aria-labelledby")
    ? ok("aria-controls + aria-labelledby wired") : fail("aria wiring missing");
  html.includes(TAB1) && html.includes(TAB2) ? ok("both panel titles in DOM") : fail("panel titles missing");
  html.includes(HEADING_TEXT) ? ok("nested panel content (heading) in DOM") : fail("nested content missing");
  html.includes(`href="${CTA_HREF}"`) ? ok("nested button is a clickable anchor") : fail("nested button href missing");
  !/pointer-events\s*:\s*none|pointer-events-none/.test(html) ? ok("no pointer-events blocker") : fail("pointer-events blocker");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/EditorTabsPreview|data-editor-|backToPage|nestedEditingHelper/.test(html) ? ok("no editor chrome leaked") : fail("editor chrome leaked");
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
  console.log(problems === 0 ? "\n✓ X7L-B QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
