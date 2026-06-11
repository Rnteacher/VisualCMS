/**
 * X7I-Fix QA — public componentInstance interactivity.
 *
 * Creates a published Hero containing a button link + mailto/tel links, inserts
 * it into a temporary scratch page as ONE componentInstance, then verifies the
 * public preview renders the resolved content as real clickable anchors with no
 * pointer-events blocker. Cleans up all QA rows. No real page or assignment is
 * touched. Run (dev server on :3000): npx tsx tmp/x7ifix-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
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
const SCRATCH_SLUG = "x7ifix-hero-scratch";
const CTA_HREF = "https://example.com/x7ifix-cta";
const MAILTO = "mailto:qa-x7ifix@example.com";
const TEL = "tel:0500000000";
const HEADING_TEXT = "X7I-Fix QA Hero כותרת";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let heroId: string | null = null;
let pageId: string | null = null;

function heroLayout() {
  const headingId = uuid();
  const buttonId = uuid();
  const richId = uuid();
  const sectionId = uuid();
  const place = (widgetId: string, row: number, rowSpan: number, colSpan: number) =>
    ({ widgetId, col: 1, row, colSpan, rowSpan });
  return [
    {
      id: sectionId,
      type: "gridSection",
      settings: { maxWidth: "wide", background: "muted", paddingY: "xl", paddingX: "md" },
      widgets: [
        { id: headingId, type: "heading", props: { text: HEADING_TEXT, level: "h1" } },
        { id: buttonId, type: "button", props: { label: "QA CTA", href: CTA_HREF, variant: "primary" } },
        {
          id: richId,
          type: "richText",
          props: { html: `<p>Contact <a href="${MAILTO}">email</a> or <a href="${TEL}">call</a>.</p>` },
        },
      ],
      layouts: {
        desktop: [place(headingId, 1, 2, 8), place(buttonId, 3, 1, 3), place(richId, 4, 2, 8)],
        tablet: [place(headingId, 1, 2, 8), place(buttonId, 3, 1, 4), place(richId, 4, 2, 8)],
        mobile: [place(headingId, 1, 2, 4), place(buttonId, 3, 1, 4), place(richId, 4, 2, 4)],
      },
    },
  ];
}

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  // 1. Hero with interactive links.
  console.log("=== Create + publish Hero with links ===");
  const layout = heroLayout();
  const validation = validateReusableComponentLayoutJson(layout);
  validation.ok ? ok("hero layout validates") : fail(`invalid: ${validation.errors?.join("; ")}`);
  const { data: hero, error: heroErr } = await sb.from("reusable_components").insert({
    site_id: site.id, name: "X7I-Fix QA Hero", description: null,
    category: "hero", layout_json: layout, status: "published",
  }).select("id").single();
  if (heroErr || !hero) { fail(`hero create failed: ${heroErr?.message}`); return; }
  heroId = hero.id;
  ok("published hero created");

  // 2. Insert into temp scratch page as ONE componentInstance.
  console.log("=== Insert as componentInstance ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const widgetId = uuid();
  const sectionId = uuid();
  const pl = () => ({ widgetId, col: 1, row: 1, colSpan: 12, rowSpan: 5 });
  const pageLayout = {
    version: 1,
    sections: [{
      id: sectionId, type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
      widgets: [{ id: widgetId, type: "componentInstance", props: { componentId: heroId, label: "Hero" } }],
      layouts: { desktop: [pl()], tablet: [pl()], mobile: [pl()] },
    }],
  };
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7I-Fix Hero Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout: pageLayout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created with one componentInstance");

  // 3. Public preview interactivity.
  console.log("=== Public preview interactivity ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes(HEADING_TEXT) ? ok("resolved hero content present") : fail("hero content missing");
  html.includes(`href="${CTA_HREF}"`) ? ok("CTA button anchor href present (clickable)") : fail("CTA href missing");
  html.includes(`href="${MAILTO}"`) ? ok("mailto link present (clickable)") : fail("mailto missing");
  html.includes(`href="${TEL}"`) ? ok("tel link present (clickable)") : fail("tel missing");
  html.includes(`data-component-id="${heroId}"`) ? ok("componentInstance wrapper present") : fail("componentInstance wrapper missing");
  // The key regression: no pointer-events blocker anywhere in the public page.
  !/pointer-events\s*:\s*none|pointer-events-none|pointerEvents/i.test(html)
    ? ok("no pointer-events blocker in public HTML") : fail("pointer-events blocker leaked into public HTML");
  !/data-editor-component-instance-frame|data-editor-component-source-link|EditorComponentInstanceFrame/.test(html)
    ? ok("no editor sealed-frame chrome in public HTML") : fail("editor frame chrome leaked into public HTML");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/Application error: a server-side exception|__next_error__/.test(html) ? ok("no runtime error markers") : fail("runtime error marker");

  // 4. Safety.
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
  if (heroId) {
    const { error } = await sb.from("reusable_components").delete().eq("id", heroId);
    console.log(error ? `  ✗ hero cleanup failed: ${error.message}` : "  ✓ scratch hero deleted");
  }
}

async function run() {
  try { await main(); } finally { await cleanup(); }
  console.log(problems === 0 ? "\n✓ X7I-Fix QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
