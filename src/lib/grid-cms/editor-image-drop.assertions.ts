/**
 * editor-image-drop.assertions — E5 image drop/paste pure core.
 * Run: npx tsx src/lib/grid-cms/editor-image-drop.assertions.ts
 */

import {
  MAX_IMAGE_DROP_BYTES,
  isAcceptedImageFile,
  pickImageFile,
  insertImageWidgetIntoSection,
} from "./editor-image-drop";
import type { GridSection, ImageWidgetProps, WidgetInstance } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-image-drop (E5) assertions");

// --- isAcceptedImageFile ----------------------------------------------------
check("accepts a png within bound", isAcceptedImageFile({ type: "image/png", size: 1000 }));
check("accepts jpeg", isAcceptedImageFile({ type: "image/jpeg", size: 1 }));
check("rejects non-image", !isAcceptedImageFile({ type: "application/pdf", size: 1000 }));
check("rejects empty", !isAcceptedImageFile({ type: "image/png", size: 0 }));
check("rejects oversize", !isAcceptedImageFile({ type: "image/png", size: MAX_IMAGE_DROP_BYTES + 1 }));
check("rejects null/undefined", !isAcceptedImageFile(null) && !isAcceptedImageFile(undefined));

// --- pickImageFile ----------------------------------------------------------
check("picks the first acceptable image", pickImageFile([
  { type: "text/plain", size: 5 },
  { type: "image/gif", size: 50 },
  { type: "image/png", size: 60 },
])?.type === "image/gif");
check("none acceptable → null", pickImageFile([{ type: "text/plain", size: 5 }]) === null);

// --- insertImageWidgetIntoSection ------------------------------------------
const section = {
  id: "s1",
  type: "gridSection",
  settings: { maxWidth: "wide", background: "default", paddingY: "md" },
  layouts: {
    desktop: [{ widgetId: "w1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    tablet: [{ widgetId: "w1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    mobile: [{ widgetId: "w1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
  },
  widgets: [{ id: "w1", type: "text", props: { text: "A" } }] as unknown as WidgetInstance[],
} as GridSection;

{
  const res = insertImageWidgetIntoSection(section, { mediaAssetId: "asset-9", alt: "Logo" });
  check("adds exactly one widget", res.section.widgets.length === 2);
  const added = res.section.widgets.find((w) => w.id === res.widgetId);
  check("added widget is an image", added?.type === "image");
  check("carries the media asset id", (added?.props as ImageWidgetProps).mediaAssetId === "asset-9");
  check("carries the alt text", (added?.props as ImageWidgetProps).alt === "Logo");
  check("adds a desktop placement for the new id", (res.section.layouts.desktop ?? []).some((p) => p.widgetId === res.widgetId));
  check("adds placements on tablet + mobile too",
    (res.section.layouts.tablet ?? []).some((p) => p.widgetId === res.widgetId) &&
    (res.section.layouts.mobile ?? []).some((p) => p.widgetId === res.widgetId));
  check("does not mutate the input section", section.widgets.length === 1);
}
{
  const res = insertImageWidgetIntoSection(section, { src: "https://cdn.example/a.png" });
  check("src insert sets the src prop", (res.section.widgets.find((w) => w.id === res.widgetId)?.props as ImageWidgetProps).src === "https://cdn.example/a.png");
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-image-drop assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-image-drop (E5) assertions passed.");
