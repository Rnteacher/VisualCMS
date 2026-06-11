/**
 * X7N-C QA - CardsGrid local Container Widget MVP.
 *
 * Requires the app server on localhost:3000.
 * Run: npx tsx tmp/x7nc-qa.ts
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { createDefaultCardsGridProps } from "@/lib/grid-cms/cardsgrid-widgets";
import { collectMediaAssetIds } from "@/lib/grid-cms/media-asset-ids";
import type {
  CardsGridWidgetProps,
  CardsWidgetProps,
  GridPageLayout,
  GridSection,
} from "@/lib/grid-cms/schema";

const env: Record<string, string> = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const parts = trimmed.split("=");
    env[parts[0].trim()] = parts.slice(1).join("=").trim();
  });

const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY!,
);

const SCRATCH_SLUG = "x7nc-cardsgrid-scratch";
const EXPECTED_COUNTS = {
  "home-draft": 5,
  about: 6,
  projects: 5,
  contact: 4,
} as const;

let problems = 0;
let scratchPageId: string | null = null;

function ok(message: string) {
  console.log(`  ok  ${message}`);
}

function fail(message: string) {
  console.error(`  FAIL  ${message}`);
  problems++;
}

function uuid() {
  return crypto.randomUUID();
}

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) throw new Error("local-site not found");

  const { data: assignsBefore } = await sb
    .from("site_layout_assignments")
    .select("id")
    .eq("site_id", site.id);
  const assignmentCountBefore = (assignsBefore ?? []).length;

  const { data: pagesBefore } = await sb
    .from("pages")
    .select("slug,layout")
    .in("slug", Object.keys(EXPECTED_COUNTS));
  for (const [slug, count] of Object.entries(EXPECTED_COUNTS)) {
    const page = (pagesBefore ?? []).find((p) => p.slug === slug);
    const actual = Array.isArray(page?.layout?.sections)
      ? page.layout.sections.length
      : -1;
    actual === count
      ? ok(`${slug} section count baseline ${count}`)
      : fail(`${slug} section count expected ${count}, got ${actual}`);
  }

  const { data: imageAssets } = await sb
    .from("media_assets")
    .select("id,kind,mime_type")
    .limit(20);
  const imageAssetId = (imageAssets ?? []).find(
    (asset) =>
      asset.kind === "image" ||
      (typeof asset.mime_type === "string" &&
        asset.mime_type.startsWith("image/")),
  )?.id as string | undefined;

  const cardsGridProps = createDefaultCardsGridProps();
  const firstCard = cardsGridProps.cards[0];
  const firstSection = firstCard.sections[0];
  const imageWidgetId = uuid();
  firstSection.widgets.push({
    id: imageWidgetId,
    type: "image",
    props: {
      src: "",
      alt: "CardsGrid QA image",
      caption: null,
      aspectRatio: "16/9",
      objectFit: "cover",
      mediaAssetId: imageAssetId ?? null,
    },
  } as never);
  firstSection.layouts.desktop?.push({
    widgetId: imageWidgetId,
    col: 1,
    row: 7,
    colSpan: 12,
    rowSpan: 3,
  });
  firstSection.layouts.tablet?.push({
    widgetId: imageWidgetId,
    col: 1,
    row: 7,
    colSpan: 8,
    rowSpan: 3,
  });
  firstSection.layouts.mobile?.push({
    widgetId: imageWidgetId,
    col: 1,
    row: 7,
    colSpan: 4,
    rowSpan: 3,
  });
  const button = firstSection.widgets.find((w) => w.type === "button");
  if (button) {
    button.props = { ...button.props, label: "CardsGrid QA Link", href: "#x7nc" } as never;
  }

  const cardsGridId = uuid();
  const legacyCardsId = uuid();
  const section: GridSection = {
    id: uuid(),
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
    widgets: [
      { id: cardsGridId, type: "cardsGrid", props: cardsGridProps },
      {
        id: legacyCardsId,
        type: "cards",
        props: {
          title: "Legacy Cards Regression",
          columns: 3,
          items: [
            {
              title: "Legacy Card Still Renders",
              text: "Legacy cards stay flat and valid.",
              href: "#legacy-cards",
              linkLabel: "Legacy Link",
            },
          ],
        } satisfies CardsWidgetProps,
      },
    ],
    layouts: {
      desktop: [
        { widgetId: cardsGridId, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
        { widgetId: legacyCardsId, col: 1, row: 10, colSpan: 12, rowSpan: 5 },
      ],
      tablet: [
        { widgetId: cardsGridId, col: 1, row: 1, colSpan: 8, rowSpan: 8 },
        { widgetId: legacyCardsId, col: 1, row: 10, colSpan: 8, rowSpan: 5 },
      ],
      mobile: [
        { widgetId: cardsGridId, col: 1, row: 1, colSpan: 4, rowSpan: 8 },
        { widgetId: legacyCardsId, col: 1, row: 10, colSpan: 4, rowSpan: 5 },
      ],
    },
  };

  const layout: GridPageLayout = { version: 1, sections: [section] };
  !JSON.stringify(layout).match(/"(x|y|w|h)":/)
    ? ok("scratch layout has no raw RGL keys")
    : fail("scratch layout has raw RGL keys");
  if (imageAssetId) {
    collectMediaAssetIds(layout).includes(imageAssetId)
      ? ok("media traversal includes CardsGrid nested image")
      : fail("nested CardsGrid image missing from media traversal");
  } else {
    ok("no image assets available; skipped resolved-image media check");
  }

  await sb.from("pages").delete().eq("slug", SCRATCH_SLUG);
  const { data: templatePage } = await sb
    .from("pages")
    .select("theme_id,page_kind,settings")
    .eq("slug", "component-instance-scratch")
    .maybeSingle();
  const { data: createdPage, error } = await sb
    .from("pages")
    .insert({
      site_id: site.id,
      theme_id: templatePage?.theme_id ?? null,
      title: "X7N-C CardsGrid Scratch",
      slug: SCRATCH_SLUG,
      status: "published",
      page_kind: templatePage?.page_kind ?? "standard",
      layout,
      settings: templatePage?.settings ?? {},
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !createdPage) throw new Error(error?.message ?? "scratch create failed");
  scratchPageId = createdPage.id;
  ok("scratch page created");

  const response = await fetch(`http://localhost:3000/preview/${SCRATCH_SLUG}`);
  const html = await response.text();
  response.status === 200 ? ok("public preview HTTP 200") : fail(`public preview HTTP ${response.status}`);
  html.includes('data-widget="cardsGrid"')
    ? ok("CardsGrid marker appears")
    : fail("CardsGrid marker missing");
  html.includes("grid-cols-1") && html.includes("lg:grid-cols-3")
    ? ok("CardsGrid CSS grid classes appear")
    : fail("CardsGrid CSS grid classes missing");
  html.includes("CardsGrid QA Link")
    ? ok("nested button/link content appears")
    : fail("nested button/link missing");
  html.includes("Legacy Card Still Renders")
    ? ok("legacy cards still render")
    : fail("legacy cards missing");
  if (imageAssetId) {
    html.includes(`/media/${imageAssetId}`)
      ? ok("nested CardsGrid image resolves through /media")
      : fail("nested CardsGrid image did not resolve through /media");
  }
  !/react-grid-layout|data-editor|Cannot read properties|pointer-events-none/.test(html)
    ? ok("public HTML has no RGL/editor/runtime markers")
    : fail("public HTML contains RGL/editor/runtime marker");

  const { data: pagesAfter } = await sb
    .from("pages")
    .select("slug,layout")
    .in("slug", Object.keys(EXPECTED_COUNTS));
  for (const [slug, count] of Object.entries(EXPECTED_COUNTS)) {
    const page = (pagesAfter ?? []).find((p) => p.slug === slug);
    const actual = Array.isArray(page?.layout?.sections)
      ? page.layout.sections.length
      : -1;
    actual === count
      ? ok(`${slug} section count unchanged`)
      : fail(`${slug} section count changed to ${actual}`);
  }

  const { data: assignsAfter } = await sb
    .from("site_layout_assignments")
    .select("id")
    .eq("site_id", site.id);
  (assignsAfter ?? []).length === assignmentCountBefore
    ? ok("site_layout_assignments count unchanged")
    : fail("site_layout_assignments count changed");
}

main()
  .catch((error) => {
    fail(error instanceof Error ? error.message : String(error));
  })
  .finally(async () => {
    if (scratchPageId) {
      await sb.from("pages").delete().eq("id", scratchPageId);
      ok("scratch page cleaned up");
    }
    if (problems > 0) process.exit(1);
  });

