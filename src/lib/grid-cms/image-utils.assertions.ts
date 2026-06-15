/**
 * image-utils.assertions — Phase W1 (Image v2)
 *
 * Run: npx tsx src/lib/grid-cms/image-utils.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  IMAGE_RADIUS_TOKENS,
  clampFocal,
  getImageObjectPosition,
  getImageRadiusClass,
  normalizeImageRadius,
  setImageDisplay,
} from "./image-utils";
import { ImageWidget } from "./renderer/widgets/ImageWidget";
import type { ImageWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("image-utils assertions");

const base: ImageWidgetProps = {
  src: "https://example.com/a.jpg",
  alt: "A",
  caption: null,
  aspectRatio: "16/9",
  objectFit: "cover",
};

// --- clampFocal ----------------------------------------------------------
check("clampFocal default 50 for non-number", clampFocal(undefined) === 50 && clampFocal("x") === 50);
check("clampFocal clamps to 0..100", clampFocal(-20) === 0 && clampFocal(180) === 100);
check("clampFocal rounds", clampFocal(33.6) === 34);

// --- radius --------------------------------------------------------------
check("normalizeImageRadius default lg", normalizeImageRadius(undefined) === "lg" && normalizeImageRadius("weird") === "lg");
check("normalizeImageRadius keeps a valid token", normalizeImageRadius("full") === "full");
check("getImageRadiusClass default rounded-lg", getImageRadiusClass(undefined) === "rounded-lg");
check("getImageRadiusClass full → rounded-full", getImageRadiusClass("full") === "rounded-full");
check("IMAGE_RADIUS_TOKENS has 6 tokens", IMAGE_RADIUS_TOKENS.length === 6);

// --- object-position -----------------------------------------------------
check("contain → no object-position", getImageObjectPosition({ objectFit: "contain", focalX: 10, focalY: 90 }) === undefined);
check("cover, no focal → no object-position", getImageObjectPosition({ objectFit: "cover" }) === undefined);
check("cover, centre focal → no object-position", getImageObjectPosition({ objectFit: "cover", focalX: 50, focalY: 50 }) === undefined);
check("cover, off-centre focal → object-position string", getImageObjectPosition({ objectFit: "cover", focalX: 20, focalY: 80 }) === "20% 80%");
check("cover, partial focal defaults the other axis", getImageObjectPosition({ objectFit: "cover", focalX: 0 }) === "0% 50%");
check("focal clamped in object-position", getImageObjectPosition({ objectFit: "cover", focalX: 200, focalY: -5 }) === "100% 0%");

// --- setImageDisplay -----------------------------------------------------
{
  const r = setImageDisplay(base, { rounded: "full", focalX: 999, focalY: 25 });
  check("setImageDisplay sets rounded", r.rounded === "full");
  check("setImageDisplay clamps focal", r.focalX === 100 && r.focalY === 25);
  check("setImageDisplay preserves src/alt/aspect/fit", r.src === base.src && r.alt === "A" && r.aspectRatio === "16/9" && r.objectFit === "cover");
  check("setImageDisplay normalizes a bad radius to lg", setImageDisplay(base, { rounded: "wat" as never }).rounded === "lg");
}

// --- render --------------------------------------------------------------
function render(props: ImageWidgetProps): string {
  return renderToStaticMarkup(createElement(ImageWidget, { props }));
}
check("no src renders nothing", render({ ...base, src: "" }) === "");
check("default render uses rounded-lg", render(base).includes("rounded-lg"));
check("rounded full render uses rounded-full", render({ ...base, rounded: "full" }).includes("rounded-full"));
check("off-centre focal emits object-position", render({ ...base, focalX: 20, focalY: 80 }).includes("object-position:20% 80%") || render({ ...base, focalX: 20, focalY: 80 }).includes("object-position:20%"));
check("centre focal emits no object-position", !render({ ...base, focalX: 50, focalY: 50 }).includes("object-position"));
check("contain ignores focal (no object-position)", !render({ ...base, objectFit: "contain", focalX: 10, focalY: 10 }).includes("object-position"));
check("alt is escaped", render({ ...base, alt: "<x>" }).includes("&lt;x&gt;"));

if (failures > 0) {
  console.error(`\n✗ ${failures} image-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ image-utils assertions passed.");
