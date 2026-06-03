/**
 * editor-canvas-frame.assertions — Phase X7C
 *
 * Pure assertions for the editor canvas frame resolver + the X7C profile
 * sizing values. Run:
 *   npx tsx src/lib/grid-cms/editor-canvas-frame.assertions.ts
 */

import { resolveEditorCanvasFrame } from "./editor-canvas-frame";
import {
  getActiveDesignUnitKinds,
  getAllowedWidgetTypes,
  getDesignUnitProfile,
} from "./design-unit-profiles";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

const pageCanvas = getDesignUnitProfile("page").canvas;
const componentCanvas = getDesignUnitProfile("component").canvas;
const headerCanvas = getDesignUnitProfile("header").canvas;
const footerCanvas = getDesignUnitProfile("footer").canvas;
const formCanvas = getDesignUnitProfile("form").canvas;

console.log("editor-canvas-frame assertions");

// --- page-full: full/unconstrained on desktop ------------------------------
const pageDesktop = resolveEditorCanvasFrame(pageCanvas, "desktop");
check(
  "page-full desktop is unconstrained (maxWidthPx null, minHeight 0)",
  pageDesktop.maxWidthPx === null && pageDesktop.minHeightPx === 0,
);
check(
  "page-full desktop draws no device chrome",
  pageDesktop.showDeviceChrome === false,
);

// --- component-auto: distinct, narrower desktop frame ----------------------
const componentDesktop = resolveEditorCanvasFrame(componentCanvas, "desktop");
check(
  "component-auto desktop is capped (maxWidthPx 880)",
  componentDesktop.maxWidthPx === 880,
);
check(
  "component-auto has a positive min height",
  componentDesktop.minHeightPx > 0,
);
check(
  "component-auto desktop differs from page-full desktop",
  componentDesktop.maxWidthPx !== pageDesktop.maxWidthPx,
);
check(
  "component-auto desktop draws no device chrome (clean framed surface)",
  componentDesktop.showDeviceChrome === false,
);

// --- future frames (definitions only; resolved via pure helper) ------------
const headerDesktop = resolveEditorCanvasFrame(headerCanvas, "desktop");
const footerDesktop = resolveEditorCanvasFrame(footerCanvas, "desktop");
const formDesktop = resolveEditorCanvasFrame(formCanvas, "desktop");
check(
  "header-wide-short has a small min height (88) and wide frame",
  headerDesktop.minHeightPx === 88 && headerDesktop.maxWidthPx === null,
);
check(
  "footer-wide min height is taller than header",
  footerDesktop.minHeightPx > headerDesktop.minHeightPx,
);
check(
  "form-narrow has a narrow max width (560)",
  formDesktop.maxWidthPx === 560,
);

// --- breakpoint caps -------------------------------------------------------
const componentTablet = resolveEditorCanvasFrame(componentCanvas, "tablet");
const componentMobile = resolveEditorCanvasFrame(componentCanvas, "mobile");
check(
  "tablet applies the 768 device cap (min with profile)",
  componentTablet.maxWidthPx === 768 && componentTablet.showDeviceChrome === true,
);
check(
  "mobile applies the 390 device cap (min with profile)",
  componentMobile.maxWidthPx === 390 && componentMobile.showDeviceChrome === true,
);
// page-full tablet/mobile keep the device caps too.
check(
  "page-full tablet = 768, mobile = 390",
  resolveEditorCanvasFrame(pageCanvas, "tablet").maxWidthPx === 768 &&
    resolveEditorCanvasFrame(pageCanvas, "mobile").maxWidthPx === 390,
);

// --- safe fallback for malformed / missing input ---------------------------
const fbUndefined = resolveEditorCanvasFrame(undefined, "desktop");
check(
  "undefined canvas falls back to page-full (null, 0)",
  fbUndefined.maxWidthPx === null && fbUndefined.minHeightPx === 0,
);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fbMalformed = resolveEditorCanvasFrame({ junk: true } as any, "desktop");
check(
  "malformed canvas falls back to page-full",
  fbMalformed.maxWidthPx === null && fbMalformed.labelKey === "page",
);

// --- values are numeric / safe ---------------------------------------------
for (const bp of ["desktop", "tablet", "mobile"] as const) {
  const f = resolveEditorCanvasFrame(componentCanvas, bp);
  const okMax = f.maxWidthPx === null || (typeof f.maxWidthPx === "number" && f.maxWidthPx > 0);
  check(
    `component frame @${bp} has safe numeric values`,
    okMax && typeof f.minHeightPx === "number" && f.minHeightPx >= 0,
  );
}

// --- no mutation: returned object is fresh ---------------------------------
const frameA = resolveEditorCanvasFrame(componentCanvas, "desktop");
frameA.allowedBreakpoints.push("desktop");
const frameB = resolveEditorCanvasFrame(componentCanvas, "desktop");
check(
  "resolver returns a fresh allowedBreakpoints array (no mutation leak)",
  frameB.allowedBreakpoints.length === componentCanvas.allowedBreakpoints.length,
);

// --- X7B invariants still hold ---------------------------------------------
const activeKinds = getActiveDesignUnitKinds().sort();
check(
  "active kinds are page + component + header",
  JSON.stringify(activeKinds) ===
    JSON.stringify(["component", "header", "page"]),
);
check("header is active", getDesignUnitProfile("header").active === true);
for (const kind of ["footer", "form", "template"] as const) {
  check(`${kind} remains inactive`, getDesignUnitProfile(kind).active === false);
}
check(
  "page allowed widgets unchanged (non-empty, no componentInstance)",
  getAllowedWidgetTypes("page").length > 0 &&
    !getAllowedWidgetTypes("page").includes("componentInstance"),
);
check(
  "component allowed widgets unchanged (non-empty, no componentInstance)",
  getAllowedWidgetTypes("component").length > 0 &&
    !getAllowedWidgetTypes("component").includes("componentInstance"),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-canvas-frame assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-canvas-frame assertions passed.");
