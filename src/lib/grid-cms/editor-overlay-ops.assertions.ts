/**
 * editor-overlay-ops.assertions — C2 overlay authoring transforms.
 * Run: npx tsx src/lib/grid-cms/editor-overlay-ops.assertions.ts
 */

import {
  isWidgetOverlay,
  setWidgetOverlay,
  setWidgetZIndex,
  effectiveOverlayZIndex,
  nudgeWidgetZIndex,
  nudgeWidgetZIndexInSection,
} from "./editor-overlay-ops";
import { OVERLAY_BASE_Z_INDEX } from "./overlay-placement";
import type { GridSection, WidgetInstance, WidgetPlacement } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-overlay-ops (C2) assertions");

function placement(widgetId: string, extra: Partial<WidgetPlacement> = {}): WidgetPlacement {
  return { widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 2, ...extra };
}

function makeSection(): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    layouts: {
      desktop: [placement("w1"), placement("w2")],
      tablet: [placement("w1"), placement("w2")],
      mobile: [placement("w1"), placement("w2")],
    },
    widgets: [
      { id: "w1", type: "text", props: { text: "A" } },
      { id: "w2", type: "image", props: { src: "/x.png", alt: "" } },
    ] as unknown as WidgetInstance[],
  } as GridSection;
}

// --- setWidgetOverlay / isWidgetOverlay ------------------------------------
{
  const section = makeSection();
  check("flow widget is not an overlay", !isWidgetOverlay(section, "w1"));
  const asOverlay = setWidgetOverlay(section, "w1", true);
  check("making overlay tags every breakpoint placement",
    (asOverlay.layouts.desktop ?? []).find((p) => p.widgetId === "w1")?.layer === "overlay" &&
    (asOverlay.layouts.tablet ?? []).find((p) => p.widgetId === "w1")?.layer === "overlay" &&
    (asOverlay.layouts.mobile ?? []).find((p) => p.widgetId === "w1")?.layer === "overlay");
  check("isWidgetOverlay now true", isWidgetOverlay(asOverlay, "w1"));
  check("other widget untouched", !isWidgetOverlay(asOverlay, "w2"));
  check("making overlay does not mutate input", !isWidgetOverlay(section, "w1"));

  const backToFlow = setWidgetOverlay(asOverlay, "w1", false);
  check("returning to flow strips the layer", !isWidgetOverlay(backToFlow, "w1"));
  check("already-flow → same reference", setWidgetOverlay(section, "w1", false) === section);
  check("already-overlay → same reference", setWidgetOverlay(asOverlay, "w1", true) === asOverlay);
}

// --- z-index ----------------------------------------------------------------
{
  const widget = { id: "w1", type: "text", props: { text: "A" } } as unknown as WidgetInstance;
  check("effective z defaults to overlay base", effectiveOverlayZIndex(widget) === OVERLAY_BASE_Z_INDEX);
  const z20 = setWidgetZIndex(widget, 20);
  check("setWidgetZIndex sets advanced.stacking", z20.advanced?.stacking?.zIndex === 20);
  check("setWidgetZIndex clamps to max", setWidgetZIndex(widget, 999).advanced?.stacking?.zIndex === 100);
  check("setWidgetZIndex clamps to min", setWidgetZIndex(widget, -999).advanced?.stacking?.zIndex === -10);
  check("setWidgetZIndex(undefined) clears stacking", setWidgetZIndex(z20, undefined).advanced?.stacking === undefined);
  check("clearing when nothing set → same reference", setWidgetZIndex(widget, undefined) === widget);

  const forward = nudgeWidgetZIndex(widget, 1);
  check("nudge forward from base", forward.advanced?.stacking?.zIndex === OVERLAY_BASE_Z_INDEX + 1);
  check("nudge does not mutate input", widget.advanced === undefined);
  check("nudge clamps at max (no-op → same ref)", nudgeWidgetZIndex(setWidgetZIndex(widget, 100), 1).advanced?.stacking?.zIndex === 100);
}

// --- nudgeWidgetZIndexInSection --------------------------------------------
{
  const section = makeSection();
  const next = nudgeWidgetZIndexInSection(section, "w2", -1);
  check("section nudge updates the target widget",
    next.widgets.find((w) => w.id === "w2")?.advanced?.stacking?.zIndex === OVERLAY_BASE_Z_INDEX - 1);
  check("section nudge leaves others by reference", next.widgets[0] === section.widgets[0]);
  check("unknown id → same section reference", nudgeWidgetZIndexInSection(section, "ghost", 1) === section);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-overlay-ops assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-overlay-ops (C2) assertions passed.");
