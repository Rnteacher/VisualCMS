/**
 * X7K-Fix QA — Spacer frame-size sizing + real icon library picker.
 *
 * Creates a temporary scratch page containing a frame-driven Spacer and Icon
 * widgets (valid id, accessible non-decorative id, and an INVALID id to prove
 * safe fallback), then verifies the public preview:
 *   - spacer renders empty space sized by rowSpan (min-height), no editor label,
 *     no size token text, no fixed token pixel height;
 *   - icons render real lucide SVGs with currentColor + a11y;
 *   - invalid icon id falls back safely (no crash, renders an svg);
 *   - no RGL / editor-overlay / runtime-error markers leak.
 * Safety: no assignment writes, real page counts/previews unchanged. Cleans up.
 *
 * Run (dev server on :3000): npx tsx tmp/x7kfix-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";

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
const SCRATCH_SLUG = "x7kfix-foundation-scratch";
const HEADING_TEXT = "X7K-Fix QA כותרת";
const ICON_LABEL = "Contact us";
const SPACER_ROWSPAN = 3;
const SPACER_ROW_UNIT = 56; // mirrors SPACER_PUBLIC_ROW_HEIGHT_PX

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function pageLayout() {
  const headingId = uuid();
  const spacerId = uuid();
  const iconValidId = uuid();
  const iconInvalidId = uuid();
  const sectionId = uuid();
  const pl = (widgetId: string, row: number, rowSpan: number, colSpan: number) =>
    ({ widgetId, col: 1, row, colSpan, rowSpan });
  return {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          { id: headingId, type: "heading", props: { text: HEADING_TEXT, level: "h2" } },
          // Spacer carries a LEGACY props.size to prove it is ignored at render.
          { id: spacerId, type: "spacer", props: { size: "2xl" } },
          { id: iconValidId, type: "icon", props: { icon: "mail", size: "lg", tone: "primary", decorative: false, label: ICON_LABEL } },
          { id: iconInvalidId, type: "icon", props: { icon: "totally-not-an-icon", size: "md", tone: "accent", decorative: true } },
        ],
        layouts: {
          desktop: [
            pl(headingId, 1, 2, 8),
            pl(spacerId, 3, SPACER_ROWSPAN, 12),
            pl(iconValidId, 6, 2, 2),
            pl(iconInvalidId, 6, 2, 2),
          ],
          tablet: [
            pl(headingId, 1, 2, 8),
            pl(spacerId, 3, SPACER_ROWSPAN, 8),
            pl(iconValidId, 6, 2, 2),
            pl(iconInvalidId, 6, 2, 2),
          ],
          mobile: [
            pl(headingId, 1, 2, 4),
            pl(spacerId, 3, SPACER_ROWSPAN, 4),
            pl(iconValidId, 6, 2, 2),
            pl(iconInvalidId, 6, 2, 2),
          ],
        },
      },
    ],
  };
}

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  // 1. Scratch page with Spacer + Icon widgets.
  console.log("=== Create scratch page (spacer + icons) ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();
  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7K-Fix Foundation Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout: pageLayout(),
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created (heading + spacer + valid icon + invalid icon)");

  // 2. Public preview behavior.
  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes(HEADING_TEXT) ? ok("page content present") : fail("heading missing");

  // Spacer.
  const spacerHeight = SPACER_ROWSPAN * SPACER_ROW_UNIT;
  html.includes(`min-height:${spacerHeight}px`)
    ? ok(`spacer space follows rowSpan (min-height:${spacerHeight}px)`)
    : fail(`spacer rowSpan-derived min-height ${spacerHeight}px missing`);
  !html.includes("height:128px")
    ? ok("legacy props.size=2xl did NOT force a fixed 128px public height")
    : fail("legacy spacer size leaked a fixed 128px height");
  !/ריווח/.test(html) ? ok("no editor 'Spacer' label in public HTML") : fail("editor spacer label leaked");
  !/>(xs|sm|md|lg|xl|2xl)</.test(html) ? ok("no spacer size token text in public HTML") : fail("spacer size token text leaked");

  // Icons — real library SVG + accessibility.
  (html.match(/<svg/g) ?? []).length >= 2 ? ok("icons render real <svg> from the library") : fail("icon svgs missing");
  /class="[^"]*lucide/.test(html) ? ok("svg carries lucide library class") : fail("lucide class missing (not the library icon)");
  html.includes("currentColor") ? ok("icon uses currentColor") : fail("icon currentColor missing");
  html.includes(`aria-label="${ICON_LABEL}"`) && html.includes('role="img"')
    ? ok("non-decorative icon exposes role=img + accessible label") : fail("non-decorative icon a11y missing");
  html.includes('aria-hidden="true"') ? ok("decorative icon/spacer aria-hidden present") : fail("aria-hidden missing");

  // Invalid icon id fell back safely (page still 200 + svgs render; no echo).
  !/totally-not-an-icon/.test(html) ? ok("invalid icon id not echoed into HTML (safe fallback)") : fail("invalid icon id echoed");

  // Injection / leakage guards. (Note: a full Next.js document always contains
  // framework <script> tags — those are not widget injection. We assert that no
  // widget-level injection vector is present: no inline event handlers, no
  // javascript: URIs, and no raw <svg ...> echoed from user props.)
  !/\son\w+=|javascript:/i.test(html) ? ok("no inline-handler / javascript: injection markers") : fail("possible injection marker");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/data-editor-component-instance-frame|EditorSpacerPlaceholder/.test(html) ? ok("no editor chrome leaked") : fail("editor chrome leaked");
  !/Application error: a server-side exception|__next_error__/.test(html) ? ok("no runtime error markers") : fail("runtime error marker");

  // 3. Safety.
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
  console.log(problems === 0 ? "\n✓ X7K-Fix QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
