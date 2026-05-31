/**
 * Assertions for collectMediaAssetIds.
 *
 * Run with:  npx tsx src/lib/cms/media-resolve.assertions.ts
 *
 * No test framework, no packages beyond what is already installed.
 * Pattern follows the existing *.assertions.ts convention.
 *
 * Imports from the pure `media-asset-ids.ts` module (no server-only guard)
 * so `npx tsx` can run this without a Next.js / webpack context.
 */

import { collectMediaAssetIds } from "@/lib/grid-cms/media-asset-ids";
import type { GridPageLayout } from "@/lib/grid-cms/schema";

let passed = 0;
let failed = 0;

function assert(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ ${label}`);
    console.error(`    expected: ${JSON.stringify(expected)}`);
    console.error(`    actual:   ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLayout(
  widgets: { type: string; props: Record<string, unknown> }[],
): GridPageLayout {
  return {
    version: 1,
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md" },
        layouts: { desktop: [], tablet: [], mobile: [] },
        widgets: widgets.map((w, i) => ({
          id: `w${i}`,
          type: w.type as "image",
          props: w.props as never,
        })),
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Test cases
// ---------------------------------------------------------------------------

console.log("\ncollectMediaAssetIds");

// Empty layout — no sections
assert(
  "empty layout returns []",
  collectMediaAssetIds({ version: 1, sections: [] }),
  [],
);

// Image widget without mediaAssetId
assert(
  "image widget without mediaAssetId returns []",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "image",
        props: { src: "https://example.com/a.jpg", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover" },
      },
    ]),
  ),
  [],
);

// Image widget with mediaAssetId
assert(
  "image widget with mediaAssetId returns [id]",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "image",
        props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: "uuid-img-1" },
      },
    ]),
  ),
  ["uuid-img-1"],
);

// Image widget with null mediaAssetId (explicitly cleared)
assert(
  "image widget with null mediaAssetId returns []",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "image",
        props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: null },
      },
    ]),
  ),
  [],
);

// Hero widget with backgroundMediaAssetId
assert(
  "hero widget with backgroundMediaAssetId returns [id]",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "hero",
        props: { heading: "H", subheading: "", ctaLabel: "", ctaHref: "#", backgroundImageUrl: null, overlayOpacity: 0, backgroundMediaAssetId: "uuid-hero-1" },
      },
    ]),
  ),
  ["uuid-hero-1"],
);

// Mixed: image + hero, each with asset references
assert(
  "mixed widgets return both IDs (deduplicated)",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "image",
        props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: "uuid-a" },
      },
      {
        type: "hero",
        props: { heading: "H", subheading: "", ctaLabel: "", ctaHref: "#", backgroundImageUrl: null, overlayOpacity: 0, backgroundMediaAssetId: "uuid-b" },
      },
    ]),
  ),
  ["uuid-a", "uuid-b"],
);

// Duplicate IDs across multiple widgets — deduplicated
assert(
  "duplicate IDs are deduplicated",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "image",
        props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: "uuid-shared" },
      },
      {
        type: "image",
        props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: "uuid-shared" },
      },
    ]),
  ),
  ["uuid-shared"],
);

// Cards widget with per-item mediaAssetId
assert(
  "cards item mediaAssetId values are collected",
  collectMediaAssetIds(
    makeLayout([
      {
        type: "cards",
        props: {
          title: "Cards",
          columns: 3,
          items: [
            { title: "A", mediaAssetId: "uuid-card-a" },
            { title: "B", imageUrl: "https://example.com/b.jpg" },
            { title: "C", mediaAssetId: "uuid-card-c" },
          ],
        },
      },
    ]),
  ),
  ["uuid-card-a", "uuid-card-c"],
);

// Non-image/hero widgets are ignored
assert(
  "richText and cta widgets do not contribute IDs",
  collectMediaAssetIds(
    makeLayout([
      { type: "richText", props: { html: "<p>hi</p>" } },
      { type: "cta", props: { heading: "H", body: "", buttonLabel: "B", buttonHref: "#", align: "center" } },
    ]),
  ),
  [],
);

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
