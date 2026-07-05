/**
 * Assertion tests for media-asset-ids.ts pure helpers.
 *
 * Run with:
 *   npx tsx src/lib/grid-cms/media-asset-ids.assertions.ts
 */

import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
} from "./media-asset-ids";
import type { GridPageLayout, GridSection } from "./schema";

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ok  ${label}`);
    passed++;
  } else {
    console.error(`  FAIL  ${label}`);
    failed++;
  }
}

const section: GridSection = {
  id: "sec-1",
  type: "gridSection",
  settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
  layouts: {
    desktop: [],
    tablet: [],
    mobile: [],
  },
  widgets: [
    {
      id: "image-1",
      type: "image",
      props: {
        src: "",
        alt: "",
        caption: null,
        aspectRatio: "16/9",
        objectFit: "cover",
        mediaAssetId: "media-image",
      },
    },
    {
      id: "video-1",
      type: "video",
      props: {
        mediaAssetId: "media-video",
        src: "",
        posterMediaAssetId: "media-poster",
        posterUrl: "",
        title: "",
        controls: true,
        autoplay: false,
        muted: false,
        loop: false,
        playsInline: true,
        aspectRatio: "16:9",
      },
    },
  ],
};

const layout: GridPageLayout = {
  version: 1,
  sections: [section],
};

console.log("\ncollectMediaAssetIds");

{
  const ids = collectMediaAssetIds(layout);
  assert("collects image media", ids.includes("media-image"));
  assert("collects video media", ids.includes("media-video"));
  assert("collects video poster media", ids.includes("media-poster"));
  assert("deduplicates repeated media", ids.filter((id) => id === "media-image").length === 1);
}

console.log("\ncollectMediaAssetIdsFromSections");

{
  const ids = collectMediaAssetIdsFromSections([section]);
  assert("section helper collects image media", ids.includes("media-image"));
  assert("section helper collects video media", ids.includes("media-video"));
  assert("section helper collects video poster media", ids.includes("media-poster"));
  assert("section helper returns 3 distinct ids", ids.length === 3);
}

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
