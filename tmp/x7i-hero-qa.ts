/**
 * X7I Hero design-unit lifecycle QA. Creates a scratch Hero, publishes it,
 * inserts it into a temporary scratch page as a single locked componentInstance,
 * verifies the public preview renders it, then cleans up all QA rows.
 *
 * Mirrors createReusableComponent / publishReusableComponent inserts (DB-level)
 * because the real routes are behind the /admin auth proxy. No real Chamama
 * page, no site_layout_assignments, are touched.
 *
 * Run (dev server on :3000): npx tsx tmp/x7i-hero-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createDefaultHeroSections } from "@/lib/grid-cms/defaults";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";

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
const SCRATCH_SLUG = "x7i-hero-scratch";
let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let heroId: string | null = null;
let pageId: string | null = null;

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  // Baseline snapshots.
  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  // --- 1. Default hero layout is valid ------------------------------------
  console.log("=== Default hero layout ===");
  const heroLayout = createDefaultHeroSections();
  const validation = validateReusableComponentLayoutJson(heroLayout);
  validation.ok ? ok("default hero layout validates") : fail(`invalid: ${validation.errors?.join("; ")}`);
  const heroWidgetTypes = heroLayout.flatMap((s) => s.widgets.map((w) => w.type)).sort();
  JSON.stringify([...new Set(heroWidgetTypes)]) === JSON.stringify(["button", "heading", "image", "text"])
    ? ok("hero composes primitives heading/text/button/image") : fail(`unexpected widgets: ${heroWidgetTypes}`);

  // --- 2. Create scratch Hero (reusable_components only) -------------------
  console.log("=== Create Hero ===");
  const { data: created, error: createErr } = await sb
    .from("reusable_components")
    .insert({
      site_id: site.id,
      name: "X7I Hero QA",
      description: null,
      category: "hero",
      layout_json: heroLayout,
      status: "draft",
    })
    .select("*")
    .single();
  if (createErr || !created) { fail(`create failed: ${createErr?.message}`); return; }
  heroId = created.id;
  created.category === "hero" ? ok("category is hero") : fail(`category=${created.category}`);
  created.status === "draft" ? ok("status is draft") : fail(`status=${created.status}`);
  created.version === 1 ? ok("version starts at 1") : fail(`version=${created.version}`);

  // --- 3. Publish Hero -----------------------------------------------------
  console.log("=== Publish Hero ===");
  const { data: published } = await sb
    .from("reusable_components")
    .update({ status: "published", is_archived: false })
    .eq("id", heroId).select("status").maybeSingle();
  published?.status === "published" ? ok("status is published") : fail(`status=${published?.status}`);

  // --- 4. Insert into a temp scratch page as ONE componentInstance --------
  console.log("=== Insert into scratch page as linked componentInstance ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("site_id,theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const widgetId = uuid();
  const sectionId = uuid();
  const pl = (): { widgetId: string; col: number; row: number; colSpan: number; rowSpan: number } =>
    ({ widgetId, col: 1, row: 1, colSpan: 12, rowSpan: 4 });
  const pageLayout = {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          { id: widgetId, type: "componentInstance", props: { componentId: heroId, label: "Hero" } },
        ],
        layouts: { desktop: [pl()], tablet: [pl()], mobile: [pl()] },
      },
    ],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id,
    theme_id: tmplPage?.theme_id ?? null,
    title: "X7I Hero Scratch",
    slug: SCRATCH_SLUG,
    status: "published",
    page_kind: tmplPage?.page_kind ?? "standard",
    layout: pageLayout,
    settings: tmplPage?.settings ?? {},
    published_at: new Date().toISOString(),
  }).select("id,layout").single();
  if (pageErr || !createdPage) { fail(`scratch page create failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;

  const widgets = createdPage.layout.sections.flatMap((s: { widgets: { type: string; props?: { componentId?: string } }[] }) => s.widgets);
  widgets.length === 1 && widgets[0].type === "componentInstance"
    ? ok("scratch page has exactly one outer componentInstance widget") : fail(`unexpected page widgets: ${JSON.stringify(widgets.map((w: {type:string}) => w.type))}`);
  widgets[0]?.props?.componentId === heroId
    ? ok("componentInstance references the hero componentId") : fail("componentInstance missing hero componentId");
  const hasClonedHeroWidgets = createdPage.layout.sections.some((s: { widgets: { type: string }[] }) =>
    s.widgets.some((w) => ["heading", "image", "button", "text"].includes(w.type)));
  !hasClonedHeroWidgets ? ok("hero internals were NOT cloned into the page layout") : fail("page layout contains cloned hero widgets");

  // --- 5. Public preview renders the hero instance ------------------------
  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok(`/preview/${SCRATCH_SLUG} HTTP 200`) : fail(`HTTP ${res.status}`);
  html.includes("כותרת ראשית מרשימה") ? ok("preview renders the hero heading content") : fail("hero heading content missing from preview");
  /react-grid-layout|ReactGridLayout/.test(html) ? fail("RGL leaked into preview") : ok("preview is RGL-free");

  // --- 6. No site_layout_assignments created ------------------------------
  console.log("=== Safety ===");
  const { data: assignsAfter } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  (assignsAfter ?? []).length === assignCountBefore
    ? ok(`no site_layout_assignments created (${assignCountBefore})`) : fail(`assignment count changed ${assignCountBefore} -> ${(assignsAfter ?? []).length}`);

  // --- 7. Real page section counts unchanged ------------------------------
  for (const [slug, exp] of Object.entries(EXPECTED)) {
    const p = (pagesBefore ?? []).find((x) => x.slug === slug);
    const count = p?.layout?.sections?.length ?? 0;
    count === exp ? ok(`${slug} sections=${count}`) : fail(`${slug} sections=${count} expected ${exp}`);
  }

  // --- 8. Real previews still 200 -----------------------------------------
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
  if (heroId) {
    const { error } = await sb.from("reusable_components").delete().eq("id", heroId);
    console.log(error ? `  ✗ hero cleanup failed: ${error.message}` : "  ✓ scratch hero deleted");
  }
}

async function run() {
  try {
    await main();
  } finally {
    await cleanup();
  }
  console.log(problems === 0 ? "\n✓ X7I Hero QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}

void run();
