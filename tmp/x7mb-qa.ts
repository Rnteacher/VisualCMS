/**
 * X7M-B QA — Gallery widget. Pure-helper checks + a scratch page with a
 * populated gallery (captions on), an empty gallery (placeholder), and a video
 * (regression). Verifies public rendering, captions gating, media resolution,
 * deep-clone + pattern-insert id regeneration, and real-page safety.
 *
 * Run (dev server on :3000): npx tsx tmp/x7mb-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  deepCloneGalleryProps,
  normalizeGalleryProps,
} from "@/lib/grid-cms/gallery-utils";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { collectMediaAssetIds } from "@/lib/grid-cms/media-asset-ids";
import type { GalleryWidgetProps, GridSection } from "@/lib/grid-cms/schema";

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
const SCRATCH_SLUG = "x7mb-gallery-scratch";
const VISIBLE_CAPTION = "X7MB Visible Caption";
const HIDDEN_CAPTION = "X7MB Hidden Caption";

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);
const uuid = () => crypto.randomUUID();

let pageId: string | null = null;

function galleryItemIds(props: GalleryWidgetProps): string[] {
  return normalizeGalleryProps(props).items.map((i) => i.id);
}

function pureChecks() {
  console.log("=== Pure checks ===");
  const props: GalleryWidgetProps = {
    items: [
      { id: "g1", mediaAssetId: "asset-a", alt: "A", caption: "CA" },
      { id: "g1", mediaAssetId: "asset-b" }, // dup id repaired
      { id: "g3", mediaAssetId: 99 as unknown as string }, // invalid → null
    ],
    layout: "grid",
    columns: 4,
    gap: "lg",
    aspectRatio: "1:1",
    showCaptions: true,
  };
  const n = normalizeGalleryProps(props);
  new Set(n.items.map((i) => i.id)).size === n.items.length ? ok("item ids unique after normalize") : fail("dup ids");
  n.items[2].mediaAssetId === null ? ok("invalid mediaAssetId dropped to null") : fail("invalid media kept");

  const origIds = new Set(galleryItemIds(props));
  const clone = deepCloneGalleryProps(props);
  clone.items.every((i) => !origIds.has(i.id)) ? ok("deep clone regenerates item ids") : fail("deep clone shares ids");
  clone.columns === 4 && clone.gap === "lg" && clone.aspectRatio === "1:1"
    ? ok("deep clone preserves options") : fail("options lost");

  const section: GridSection = {
    id: uuid(),
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    layouts: { desktop: [{ widgetId: "gal", col: 1, row: 1, colSpan: 12, rowSpan: 6 }] },
    widgets: [{ id: "gal", type: "gallery", props }],
  };
  const a = cloneSectionsForPatternInsert([section]);
  const b = cloneSectionsForPatternInsert([section]);
  const aIds = galleryItemIds(a[0].widgets[0].props as GalleryWidgetProps);
  const bIds = new Set(galleryItemIds(b[0].widgets[0].props as GalleryWidgetProps));
  aIds.every((id) => !origIds.has(id)) && aIds.every((id) => !bIds.has(id))
    ? ok("pattern insert ×2 → disjoint gallery item ids") : fail("pattern insert id collision");
}

async function main() {
  pureChecks();

  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  // Find up to 3 real image media assets (optional — gallery still renders without).
  const { data: imageAssets } = await sb
    .from("media_assets")
    .select("id,kind,mime_type")
    .limit(50);
  const imgIds = (imageAssets ?? [])
    .filter((a) => a.kind === "image" || (typeof a.mime_type === "string" && a.mime_type.startsWith("image/")))
    .slice(0, 3)
    .map((a) => a.id as string);
  console.log(`  (found ${imgIds.length} real image asset(s) for QA)`);

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  const assignCountBefore = (assignsBefore ?? []).length;
  const { data: pagesBefore } = await sb.from("pages").select("slug,layout");

  console.log("=== Create scratch page (populated + empty gallery + video) ===");
  const { data: tmplPage } = await sb.from("pages")
    .select("theme_id,page_kind,settings").eq("slug", "component-instance-scratch").maybeSingle();

  const gal1Id = uuid();
  const gal2Id = uuid();
  const videoId = uuid();
  const sectionId = uuid();

  const gal1Items = (imgIds.length ? imgIds : [null, null, null]).map((id, i) => ({
    id: uuid(),
    mediaAssetId: id,
    alt: `QA Alt ${i + 1}`,
    caption: i === 0 ? VISIBLE_CAPTION : `cap ${i + 1}`,
  }));

  const gallery1: GalleryWidgetProps = {
    items: gal1Items,
    layout: "grid",
    columns: 3,
    gap: "md",
    aspectRatio: "4:3",
    showCaptions: true,
  };
  const gallery2: GalleryWidgetProps = {
    items: [{ id: uuid(), mediaAssetId: null, alt: "", caption: HIDDEN_CAPTION }],
    layout: "grid",
    columns: 3,
    gap: "md",
    aspectRatio: "4:3",
    showCaptions: false, // caption must NOT render
  };
  // Empty gallery shows the placeholder.
  const gallery3: GalleryWidgetProps = { items: [], layout: "grid", columns: 3, gap: "md", aspectRatio: "1:1", showCaptions: false };
  const gal3Id = uuid();

  const layout = {
    version: 1,
    sections: [
      {
        id: sectionId,
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          { id: gal1Id, type: "gallery", props: gallery1 },
          { id: gal2Id, type: "gallery", props: gallery2 },
          { id: gal3Id, type: "gallery", props: gallery3 },
          { id: videoId, type: "video", props: { mediaAssetId: null, src: "https://example.com/v.mp4", posterMediaAssetId: null, posterUrl: "", title: "QA Video", controls: true, autoplay: false, muted: false, loop: false, playsInline: true, aspectRatio: "16:9" } },
        ],
        layouts: {
          desktop: [
            { widgetId: gal1Id, col: 1, row: 1, colSpan: 12, rowSpan: 6 },
            { widgetId: gal2Id, col: 1, row: 7, colSpan: 12, rowSpan: 6 },
            { widgetId: gal3Id, col: 1, row: 13, colSpan: 12, rowSpan: 4 },
            { widgetId: videoId, col: 1, row: 17, colSpan: 12, rowSpan: 6 },
          ],
          tablet: [
            { widgetId: gal1Id, col: 1, row: 1, colSpan: 8, rowSpan: 6 },
            { widgetId: gal2Id, col: 1, row: 7, colSpan: 8, rowSpan: 6 },
            { widgetId: gal3Id, col: 1, row: 13, colSpan: 8, rowSpan: 4 },
            { widgetId: videoId, col: 1, row: 17, colSpan: 8, rowSpan: 6 },
          ],
          mobile: [
            { widgetId: gal1Id, col: 1, row: 1, colSpan: 4, rowSpan: 6 },
            { widgetId: gal2Id, col: 1, row: 7, colSpan: 4, rowSpan: 6 },
            { widgetId: gal3Id, col: 1, row: 13, colSpan: 4, rowSpan: 4 },
            { widgetId: videoId, col: 1, row: 17, colSpan: 4, rowSpan: 6 },
          ],
        },
      },
    ],
  };

  // Layout safety: no raw RGL keys, unique gallery item ids.
  const allItemIds = [...galleryItemIds(gallery1), ...galleryItemIds(gallery2)];
  new Set(allItemIds).size === allItemIds.length ? ok("gallery item ids unique in layout") : fail("dup item ids in layout");
  const rawRgl = JSON.stringify(layout).match(/"(x|y|w|h)":/);
  !rawRgl ? ok("layout has no raw RGL keys") : fail("raw RGL keys present");
  const traversed = collectMediaAssetIds(layout as never);
  (imgIds.length === 0 || imgIds.every((id) => traversed.includes(id)))
    ? ok("media traversal collects gallery item ids") : fail("gallery ids not traversed");

  const { data: createdPage, error: pageErr } = await sb.from("pages").insert({
    site_id: site.id, theme_id: tmplPage?.theme_id ?? null,
    title: "X7M-B Gallery Scratch", slug: SCRATCH_SLUG, status: "published",
    page_kind: tmplPage?.page_kind ?? "standard", layout,
    settings: tmplPage?.settings ?? {}, published_at: new Date().toISOString(),
  }).select("id").single();
  if (pageErr || !createdPage) { fail(`scratch page failed: ${pageErr?.message}`); return; }
  pageId = createdPage.id;
  ok("scratch page created");

  console.log("=== Public preview ===");
  const res = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await res.text();
  res.status === 200 ? ok("HTTP 200") : fail(`HTTP ${res.status}`);
  html.includes('data-widget="gallery"') ? ok("gallery wrapper present") : fail("gallery wrapper missing");
  html.includes("grid-cols-") ? ok("responsive grid columns class present") : fail("grid class missing");
  html.includes(VISIBLE_CAPTION) ? ok("caption renders when showCaptions=true") : fail("visible caption missing");
  !html.includes(HIDDEN_CAPTION) ? ok("caption hidden when showCaptions=false") : fail("hidden caption leaked");
  if (imgIds.length) {
    html.includes("/media/") ? ok("resolved image uses same-origin /media/ url") : fail("no resolved /media/ url");
  } else {
    ok("(no real image assets — skipped resolved-image check)");
  }
  html.includes("<video") ? ok("video still renders (regression)") : fail("video regression");
  !/pointer-events\s*:\s*none|pointer-events-none/.test(html) ? ok("no pointer-events blocker") : fail("pointer-events blocker");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("no RGL markers") : fail("RGL leaked");
  !/EditorGalleryPreview|data-editor-|outerPreviewHint/.test(html) ? ok("no editor chrome leaked") : fail("editor chrome leaked");
  !/lightbox|carousel|swiper/i.test(html) ? ok("no lightbox/carousel markers") : fail("lightbox/carousel marker present");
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
  console.log(problems === 0 ? "\n✓ X7M-B QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
