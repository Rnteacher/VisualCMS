/**
 * editor-widget-ops.assertions — E5 floating-toolbar section-local ops.
 *
 * Run: npx tsx src/lib/grid-cms/editor-widget-ops.assertions.ts
 */

import {
  removeWidgetFromSection,
  duplicateWidgetInSection,
  getWidgetToolbarActions,
} from "./editor-widget-ops";
import type { GridSection, WidgetInstance, WidgetPlacement } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-widget-ops (E5) assertions");

function placement(widgetId: string, row: number): WidgetPlacement {
  return { widgetId, col: 0, row, colSpan: 4, rowSpan: 2 };
}

function makeSection(): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    layouts: {
      desktop: [placement("w1", 0), placement("w2", 2)],
      tablet: [placement("w1", 0), placement("w2", 2)],
      mobile: [placement("w1", 0), placement("w2", 2)],
    },
    widgets: [
      { id: "w1", type: "text", props: { text: "Alpha" } },
      { id: "w2", type: "text", props: { text: "Beta" } },
    ] as unknown as WidgetInstance[],
  } as GridSection;
}

// --- removeWidgetFromSection ------------------------------------------------
{
  const section = makeSection();
  const next = removeWidgetFromSection(section, "w1");
  check("remove drops the widget", next.widgets.length === 1 && next.widgets[0].id === "w2");
  check("remove drops desktop placement", (next.layouts.desktop ?? []).every((p) => p.widgetId !== "w1"));
  check("remove drops tablet + mobile placements",
    (next.layouts.tablet ?? []).every((p) => p.widgetId !== "w1") &&
    (next.layouts.mobile ?? []).every((p) => p.widgetId !== "w1"));
  check("remove does not mutate the input", section.widgets.length === 2);
  check("remove unknown id → same reference", removeWidgetFromSection(section, "ghost") === section);
}

// --- duplicateWidgetInSection -----------------------------------------------
{
  const section = makeSection();
  const res = duplicateWidgetInSection(section, "w1");
  check("duplicate returns a result for a present id", res !== null);
  if (res) {
    check("duplicate adds exactly one widget", res.section.widgets.length === 3);
    check("new widget id is fresh + distinct", res.newWidgetId !== "w1" && res.newWidgetId !== "w2");
    check("new widget exists in the section", res.section.widgets.some((w) => w.id === res.newWidgetId));
    check("duplicate copies the source props", (() => {
      const w = res.section.widgets.find((x) => x.id === res.newWidgetId);
      return !!w && (w.props as { text: string }).text === "Alpha";
    })());
    check("duplicate adds a desktop placement for the new id",
      (res.section.layouts.desktop ?? []).some((p) => p.widgetId === res.newWidgetId));
    check("duplicate does not mutate the input", section.widgets.length === 2);
  }
  check("duplicate unknown id → null", duplicateWidgetInSection(section, "ghost") === null);
}

// --- getWidgetToolbarActions ------------------------------------------------
check("text → editText + advanced + duplicate + delete",
  JSON.stringify(getWidgetToolbarActions("text")) === JSON.stringify(["editText", "advanced", "duplicate", "delete"]));
check("heading → editText present", getWidgetToolbarActions("heading")[0] === "editText");
check("image → advanced + duplicate + delete (no editText)",
  JSON.stringify(getWidgetToolbarActions("image")) === JSON.stringify(["advanced", "duplicate", "delete"]));
check("every type exposes advanced + duplicate + delete",
  getWidgetToolbarActions("image").includes("advanced") &&
  getWidgetToolbarActions("image").includes("duplicate") &&
  getWidgetToolbarActions("image").includes("delete"));

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-widget-ops assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-widget-ops (E5) assertions passed.");
