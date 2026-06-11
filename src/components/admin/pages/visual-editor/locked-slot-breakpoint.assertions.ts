/**
 * locked-slot-breakpoint.assertions — Phase X7G-Editor-Slot-Responsive-Fix
 *
 * Guards the fix that makes the page editor's locked global Header/Footer slots
 * follow the editor's active breakpoint instead of always rendering the desktop
 * copy at full width.
 *
 * Two layers:
 *   (1) Source-level wiring checks — the locked slot renderer receives an active
 *       breakpoint (not a hardcoded desktop/default), is rendered by the
 *       editor-only LockedSlotPreview (not the viewport-driven public
 *       GridPageRenderer), stays excluded from the section dock and the save
 *       state hook, and the public renderer stays RGL-free.
 *   (2) Pure-logic checks — the placement/column/visibility helpers the renderer
 *       relies on actually produce breakpoint-specific output, proving a
 *       single-breakpoint render reflows rather than being constant-desktop.
 *
 * Run: npx tsx src/components/admin/pages/visual-editor/locked-slot-breakpoint.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import type { GridSection, WidgetInstance } from "@/lib/grid-cms/schema";
import { getBreakpointColumnCount } from "@/lib/grid-cms/editor-utils";
import { getPlacementForWidget } from "@/lib/grid-cms/renderer/responsive-placement";
import { isWidgetHiddenOnBreakpoint } from "@/lib/grid-cms/widget-advanced";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}
function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

// RGL marker matcher built from fragments so this guard file itself stays out of
// the repo's RGL full-presence scan (which expects RGL tokens only in the one
// editor section component).
const RGL_MARKER = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

const LOCKED_SLOT = "src/components/admin/pages/visual-editor/LockedSlotPreview.tsx";
const GRID_EDITOR = "src/components/admin/pages/visual-editor/GridVisualEditor.tsx";
const SINGLE_EDITOR =
  "src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx";
const RENDERER_FILES = [
  "src/lib/grid-cms/renderer/GridPageRenderer.tsx",
  "src/lib/grid-cms/renderer/SectionRenderer.tsx",
  "src/lib/grid-cms/renderer/WidgetRenderer.tsx",
];

console.log("locked-slot-breakpoint assertions");

// ---------------------------------------------------------------------------
// (1) Source-level wiring
// ---------------------------------------------------------------------------

const slotSrc = read(LOCKED_SLOT);
check(
  "LockedSlotPreview receives an activeBreakpoint prop",
  /activeBreakpoint\s*[:,}]/.test(slotSrc) && /activeBreakpoint/.test(slotSrc),
);
check(
  "LockedSlotPreview derives columns from the active breakpoint",
  /getBreakpointColumnCount\(\s*activeBreakpoint\s*\)/.test(slotSrc),
);
check(
  "LockedSlotPreview resolves placement with the active breakpoint",
  /getPlacementForWidget\([\s\S]*?activeBreakpoint/.test(slotSrc),
);
check(
  "LockedSlotPreview applies per-breakpoint visibility",
  /isWidgetHiddenOnBreakpoint\(\s*widget\s*,\s*activeBreakpoint\s*\)/.test(slotSrc),
);
check(
  "LockedSlotPreview does NOT hardcode a desktop breakpoint literal",
  !/"desktop"|'desktop'/.test(slotSrc),
);
check(
  "LockedSlotPreview renders through the shared WidgetRenderer",
  /\bWidgetRenderer\b/.test(slotSrc),
);
check("LockedSlotPreview is RGL-free", !RGL_MARKER.test(slotSrc));

const gridSrc = read(GRID_EDITOR);
check(
  "GridVisualEditor imports LockedSlotPreview",
  /import\s*\{[^}]*\bLockedSlotPreview\b[^}]*\}\s*from/.test(gridSrc),
);
check(
  "GridVisualEditor passes activeBreakpoint into the locked slot preview",
  /activeBreakpoint=\{activeBreakpoint\}/.test(gridSrc),
);
check(
  "GridVisualEditor no longer imports the public GridPageRenderer for slots",
  !/import\s*\{[^}]*\bGridPageRenderer\b[^}]*\}\s*from/.test(gridSrc),
);

// ---------------------------------------------------------------------------
// (1b) Locked slots stay excluded from dock + save state
// ---------------------------------------------------------------------------

const editorSrc = read(SINGLE_EDITOR);
check(
  "DesignUnitVisualEditor passes siteLayoutSlots only to the canvas (GridVisualEditor)",
  /siteLayoutSlots=\{siteLayoutSlots\}/.test(editorSrc),
);

const dockMatch = editorSrc.match(/<EditorSectionsDock[\s\S]*?\/>/);
check("EditorSectionsDock JSX block found", !!dockMatch);
if (dockMatch) {
  check(
    "section dock is fed the editable body (layout.sections)",
    /sections=\{layout\.sections\}/.test(dockMatch[0]),
  );
  check(
    "section dock does NOT receive siteLayoutSlots",
    !/siteLayoutSlots/.test(dockMatch[0]),
  );
}

const saveCallMatch = editorSrc.match(/usePageEditorState\(([\s\S]*?)\);/);
check("usePageEditorState call found", !!saveCallMatch);
if (saveCallMatch) {
  check(
    "save state hook is seeded with the editable body only (initialLayout)",
    /initialLayout/.test(saveCallMatch[1]),
  );
  check(
    "save state hook does NOT receive siteLayoutSlots (slots excluded from save)",
    !/siteLayoutSlots/.test(saveCallMatch[1]),
  );
}

// ---------------------------------------------------------------------------
// (1c) Public renderer stays RGL-free
// ---------------------------------------------------------------------------

for (const f of RENDERER_FILES) {
  check(`${f.split("/").pop()} is RGL-free`, !RGL_MARKER.test(read(f)));
}

// ---------------------------------------------------------------------------
// (2) Pure-logic: the helpers produce breakpoint-specific output
// ---------------------------------------------------------------------------

check(
  "column count differs per breakpoint (12/8/4)",
  getBreakpointColumnCount("desktop") === 12 &&
    getBreakpointColumnCount("tablet") === 8 &&
    getBreakpointColumnCount("mobile") === 4,
);

const section = {
  id: "s1",
  settings: {
    background: "default",
    maxWidth: "full",
    paddingY: "md",
  },
  widgets: [{ id: "w1", type: "text", props: { text: "x" } }],
  layouts: {
    desktop: [{ widgetId: "w1", col: 1, colSpan: 6, row: 1, rowSpan: 1 }],
    tablet: [{ widgetId: "w1", col: 1, colSpan: 4, row: 1, rowSpan: 1 }],
    mobile: [{ widgetId: "w1", col: 1, colSpan: 2, row: 1, rowSpan: 1 }],
  },
} as unknown as GridSection;

const dPl = getPlacementForWidget(section, "w1", "desktop");
const tPl = getPlacementForWidget(section, "w1", "tablet");
const mPl = getPlacementForWidget(section, "w1", "mobile");
check(
  "placement resolves per breakpoint and differs (desktop 6 / tablet 4 / mobile 2)",
  dPl?.colSpan === 6 && tPl?.colSpan === 4 && mPl?.colSpan === 2,
);

const hideMobileWidget = {
  id: "w2",
  type: "text",
  props: { text: "y" },
  advanced: { visibility: { hideMobile: true } },
} as unknown as WidgetInstance;
check(
  "visibility respects the active breakpoint (hidden mobile, shown desktop)",
  isWidgetHiddenOnBreakpoint(hideMobileWidget, "mobile") === true &&
    isWidgetHiddenOnBreakpoint(hideMobileWidget, "desktop") === false,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} locked-slot-breakpoint assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ locked-slot-breakpoint assertions passed.");
