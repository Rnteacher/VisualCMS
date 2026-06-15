/**
 * overlay-placement.assertions — Phase C2
 *
 * Pure assertions for overlay stacking + anchor→cell math. Run:
 *   npx tsx src/lib/grid-cms/overlay-placement.assertions.ts
 */

import type { DesignAdvanced } from "./design-style";
import {
  OVERLAY_BASE_Z_INDEX,
  isOverlayPlacement,
  resolveOverlayCell,
  resolveWidgetZIndex,
} from "./overlay-placement";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("overlay-placement assertions");

// --- isOverlayPlacement --------------------------------------------------
check("flow (absent layer) is not an overlay", !isOverlayPlacement({}));
check("explicit flow is not an overlay", !isOverlayPlacement({ layer: "flow" }));
check("overlay layer is an overlay", isOverlayPlacement({ layer: "overlay" }));

// --- resolveWidgetZIndex -------------------------------------------------
const withZ = (zIndex: number): DesignAdvanced => ({ stacking: { zIndex } });

check(
  "flow widget, no authored z-index → undefined (output unchanged)",
  resolveWidgetZIndex({ layer: "flow" }, undefined) === undefined,
);
check(
  "flow widget, absent layer + no advanced → undefined",
  resolveWidgetZIndex({}, undefined) === undefined,
);
check(
  "flow widget, authored z-index → that value",
  resolveWidgetZIndex({ layer: "flow" }, withZ(7)) === 7,
);
check(
  "overlay, no authored z-index → overlay base",
  resolveWidgetZIndex({ layer: "overlay" }, undefined) === OVERLAY_BASE_Z_INDEX,
);
check(
  "overlay, authored z-index overrides base",
  resolveWidgetZIndex({ layer: "overlay" }, withZ(42)) === 42,
);
check(
  "overlay, authored z-index of 0 overrides base (not falsy-coalesced)",
  resolveWidgetZIndex({ layer: "overlay" }, withZ(0)) === 0,
);
check(
  "overlay, authored negative z-index is honoured",
  resolveWidgetZIndex({ layer: "overlay" }, withZ(-3)) === -3,
);
check("overlay base default is above flow", OVERLAY_BASE_Z_INDEX > 0);

// --- resolveOverlayCell --------------------------------------------------
// 12-col grid, a 2-wide overlay.
const anchor = { col: 4, row: 3 };

check(
  "zero offset → anchor cell",
  (() => {
    const c = resolveOverlayCell(anchor, 0, 0, 12, 2);
    return c.col === 4 && c.row === 3;
  })(),
);
check(
  "positive offset shifts down/right",
  (() => {
    const c = resolveOverlayCell(anchor, 1, 2, 12, 2);
    return c.col === 5 && c.row === 5;
  })(),
);
check(
  "negative offset clamps col to 1, row to 1",
  (() => {
    const c = resolveOverlayCell({ col: 1, row: 1 }, -5, -5, 12, 2);
    return c.col === 1 && c.row === 1;
  })(),
);
check(
  "right-edge offset clamps so a span-2 overlay fits (maxCol 11)",
  (() => {
    const c = resolveOverlayCell({ col: 12, row: 1 }, 5, 0, 12, 2);
    return c.col === 11;
  })(),
);
check(
  "full-width overlay always clamps to col 1",
  resolveOverlayCell({ col: 6, row: 1 }, 3, 0, 12, 12).col === 1,
);
check(
  "row is unbounded downward",
  resolveOverlayCell({ col: 1, row: 1 }, 0, 99, 12, 2).row === 100,
);
check(
  "mobile 4-col grid clamps a span-2 overlay to maxCol 3",
  resolveOverlayCell({ col: 4, row: 1 }, 0, 0, 4, 2).col === 3,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} overlay-placement assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ overlay-placement assertions passed.");
