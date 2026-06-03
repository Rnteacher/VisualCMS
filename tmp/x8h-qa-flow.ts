/**
 * X8H programmatic QA — exercises the real editor → save → render path with the
 * actual production functions (no DB writes).
 *
 * Run: npx tsx tmp/x8h-qa-flow.ts
 */

import {
  addWidgetToTargetSection,
  updateWidgetStyle,
  updateWidgetProps,
  findWidgetById,
} from "../src/lib/grid-cms/editor-utils";
import { createDefaultGridPageLayout } from "../src/lib/grid-cms/defaults";
import { normalizeGridPageLayout } from "../src/lib/grid-cms/validate";
import { getWidgetSpacingStyle } from "../src/lib/grid-cms/widget-style";

function ok(label: string, cond: boolean) {
  if (!cond) throw new Error(`FAIL [${label}]`);
  console.log(`  ✓ ${label}`);
}

console.log("X8H QA — editor → save → render flow");

// --- 1. Add a text widget (null target ensures a section is created) ---
const added = addWidgetToTargetSection(createDefaultGridPageLayout(), null, "text");
let layout = added.layout;
const sectionId = added.sectionId;
const widgetId = added.widgetId;

// --- 2. Apply linked padding under widget.style.spacingBox (Advanced tab) ---
layout = updateWidgetStyle(layout, widgetId, {
  spacingBox: {
    padding: { top: 24, right: 24, bottom: 24, left: 24, linked: true, unit: "px" },
  },
});
let w = findWidgetById(layout, widgetId)!.widget;
ok("padding stored under widget.style.spacingBox", !!w.style?.spacingBox?.padding);
ok(
  "padding NOT inside widget.props",
  !("spacingBox" in (w.props as object)) && !("style" in (w.props as object)),
);
ok("linked flag stored", w.style!.spacingBox!.padding!.linked === true);

// --- 3. Save-path normalization preserves spacingBox ---
const normalized = normalizeGridPageLayout(layout);
const nw = findWidgetById(normalized, widgetId)!.widget;
ok(
  "spacingBox survives save normalization",
  JSON.stringify(nw.style?.spacingBox?.padding) ===
    JSON.stringify({ top: 24, right: 24, bottom: 24, left: 24, linked: true, unit: "px" }),
);

// --- 4. Render-path produces RTL logical padding (no margin) ---
const spacing = getWidgetSpacingStyle(nw.style);
ok(
  "render emits logical padding props",
  JSON.stringify(spacing) ===
    JSON.stringify({
      paddingBlockStart: "24px",
      paddingInlineEnd: "24px",
      paddingBlockEnd: "24px",
      paddingInlineStart: "24px",
    }),
);
ok("render emits no margin", !JSON.stringify(spacing).toLowerCase().includes("margin"));

// --- 5. Per-side (unlinked) update ---
layout = updateWidgetStyle(layout, widgetId, {
  spacingBox: { padding: { top: 8, bottom: 40, unit: "px" } },
});
w = findWidgetById(layout, widgetId)!.widget;
ok(
  "per-side padding stored",
  w.style!.spacingBox!.padding!.top === 8 &&
    w.style!.spacingBox!.padding!.bottom === 40 &&
    w.style!.spacingBox!.padding!.linked === undefined,
);

// --- 6. Clearing padding collapses widget.style away entirely ---
layout = updateWidgetStyle(layout, widgetId, { spacingBox: undefined });
w = findWidgetById(layout, widgetId)!.widget;
ok("clearing spacing removes widget.style", w.style === undefined);

// --- 7. Component tile insertion creates a sealed componentInstance reference ---
const ci = addWidgetToTargetSection(layout, sectionId, "componentInstance");
let ciLayout = updateWidgetProps(ci.layout, ci.widgetId, {
  componentId: "comp-123",
  label: "My Component",
});
const ciWidget = findWidgetById(ciLayout, ci.widgetId)!.widget;
ok("inserted widget type is componentInstance", ciWidget.type === "componentInstance");
ok("componentInstance has props.componentId", (ciWidget.props as any).componentId === "comp-123");
ok(
  "componentInstance does NOT copy source layout",
  !("layout" in (ciWidget.props as object)) &&
    !("layoutJson" in (ciWidget.props as object)) &&
    !("sections" in (ciWidget.props as object)),
);

console.log("✓ X8H QA flow passed.");
