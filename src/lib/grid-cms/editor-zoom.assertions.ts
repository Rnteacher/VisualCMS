/**
 * editor-zoom.assertions — E3 zoom engine pure math.
 * Run: npx tsx src/lib/grid-cms/editor-zoom.assertions.ts
 */

import {
  ZOOM_MIN,
  ZOOM_MAX,
  ZOOM_DEFAULT,
  clampZoom,
  zoomIn,
  zoomOut,
  canZoomIn,
  canZoomOut,
  computeFitZoom,
  zoomScale,
  formatZoom,
} from "./editor-zoom";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-zoom (E3) assertions");

check("clamps below min", clampZoom(5) === ZOOM_MIN);
check("clamps above max", clampZoom(500) === ZOOM_MAX);
check("rounds to integer", clampZoom(99.6) === 100);
check("NaN → default", clampZoom(NaN) === ZOOM_DEFAULT);
check("zoomIn steps up + clamps", zoomIn(100) === 110 && zoomIn(ZOOM_MAX) === ZOOM_MAX);
check("zoomOut steps down + clamps", zoomOut(100) === 90 && zoomOut(ZOOM_MIN) === ZOOM_MIN);
check("canZoomIn false at max", !canZoomIn(ZOOM_MAX) && canZoomIn(100));
check("canZoomOut false at min", !canZoomOut(ZOOM_MIN) && canZoomOut(100));
check("fit shrinks oversized content", computeFitZoom(1000, 500) === 50);
check("fit never exceeds 100", computeFitZoom(400, 1000) === 100);
check("fit honours padding", computeFitZoom(1000, 540, 40) === 50);
check("fit degenerate → default", computeFitZoom(0, 500) === ZOOM_DEFAULT && computeFitZoom(1000, 0) === ZOOM_DEFAULT);
check("scale is zoom/100", zoomScale(75) === 0.75 && zoomScale(100) === 1);
check("format adds %", formatZoom(75) === "75%");

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-zoom assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-zoom (E3) assertions passed.");
