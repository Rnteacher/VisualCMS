/**
 * widget-design-props assertions — Phase D2.
 *
 * Guards the curated "widget-specific" design-prop registry: every option is a
 * real member of the widget's own prop enum, the pure builders produce valid
 * single-key patches (numeric coercion, clear, out-of-list rejection), and a
 * built patch merges into props without touching sibling props.
 *
 * Run: npx tsx src/lib/grid-cms/widget-design-props.assertions.ts
 */

import { readFileSync } from "node:fs";
import {
  WIDGET_DESIGN_PROPS,
  getWidgetDesignProps,
  hasWidgetDesignProps,
  buildSelectPropPatch,
  buildTogglePropPatch,
  buildNumberPropPatch,
  readSelectPropValue,
  readTogglePropValue,
  readNumberPropValue,
  type DesignPropSelect,
  type DesignPropToggle,
  type DesignPropNumber,
} from "./widget-design-props";
import { ALERT_VARIANTS } from "./alert-utils";
import { BADGE_VARIANTS, BADGE_TONES, BADGE_SIZES } from "./badge-utils";
import { addWidgetToTargetSection, updateWidgetProps } from "./editor-utils";
import {
  createDefaultGridPageLayout,
  createDefaultGridSection,
} from "./defaults";
import type { GridPageLayout } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

console.log("widget design props assertions (D2)");

// 1. Every option value is a member of the widget's own prop enum. Enums that
//    have a runtime array are cross-checked against it; the rest are pinned to
//    the schema's literal union here (a schema change must update both).
const EXPECTED: Record<string, readonly string[]> = {
  image_objectFit: ["cover", "contain"],
  image_aspectRatio: ["auto", "1/1", "4/3", "16/9", "3/2"],
  image_rounded: ["none", "sm", "md", "lg", "xl", "full"],
  button_buttonStyle: ["filled", "outline", "ghost", "soft"],
  button_size: ["sm", "md", "lg"],
  badge_variant: BADGE_VARIANTS,
  badge_tone: BADGE_TONES,
  badge_size: BADGE_SIZES,
  alert_variant: ALERT_VARIANTS,
  divider_thickness: ["thin", "medium", "thick"],
  divider_style: ["solid", "dashed", "dotted"],
  divider_tone: ["muted", "primary", "accent", "text"],
  gallery_columns: ["2", "3", "4"],
  gallery_gap: ["none", "sm", "md", "lg"],
  video_aspectRatio: ["16:9", "4:3", "1:1", "9:16", "auto"],
  embed_aspectRatio: ["16:9", "4:3", "1:1", "9:16"],
  // Phase D3 — token colours (semantic tones) + more enum coverage.
  icon_size: ["sm", "md", "lg", "xl"],
  icon_tone: ["muted", "text", "primary", "accent"],
  shape_kind: ["blob", "circle", "square", "triangle", "wave", "diagonal", "ring", "star"],
  shape_tone: ["primary", "accent", "muted", "text"],
  chart_type: ["bar", "line", "area", "pie", "donut"],
  chart_tone: ["primary", "accent", "muted"],
  pricing_columns: ["2", "3", "4"],
};

for (const [type, controls] of Object.entries(WIDGET_DESIGN_PROPS)) {
  for (const control of controls ?? []) {
    if (control.kind !== "select") continue;
    const expected = EXPECTED[control.id];
    check(
      `${type}.${control.id} options match the widget enum`,
      !!expected &&
        control.options.length === expected.length &&
        control.options.every((o) => expected.includes(o)),
    );
  }
}

// 2. i18n coverage — every control + option has a Hebrew label in he.ts.
{
  const heSrc = readFileSync("src/lib/i18n/he.ts", "utf8");
  const wsStart = heSrc.indexOf("widgetSpecific: {");
  const ws = wsStart >= 0 ? heSrc.slice(wsStart, wsStart + 8000) : "";
  for (const controls of Object.values(WIDGET_DESIGN_PROPS)) {
    for (const control of controls ?? []) {
      check(`i18n has control label ${control.id}`, ws.includes(`${control.id}:`));
      if (control.kind === "select") {
        for (const opt of control.options) {
          // Option keys are quoted when non-identifier (e.g. "16:9", "4/3").
          const present = ws.includes(`${opt}:`) || ws.includes(`"${opt}":`);
          check(`i18n has option ${control.id}.${opt}`, present);
        }
      }
    }
  }
}

// 3. Select builder — valid value, numeric coercion, clear, out-of-list reject.
{
  const fit = getWidgetDesignProps("image").find((c) => c.id === "image_objectFit") as DesignPropSelect;
  check("select build sets the prop", JSON.stringify(buildSelectPropPatch(fit, "contain")) === JSON.stringify({ objectFit: "contain" }));
  check("select build clears on empty", JSON.stringify(buildSelectPropPatch(fit, "")) === JSON.stringify({ objectFit: undefined }));
  check("select build rejects out-of-list", buildSelectPropPatch(fit, "url(evil)") === undefined);

  const cols = getWidgetDesignProps("gallery").find((c) => c.id === "gallery_columns") as DesignPropSelect;
  const colsPatch = buildSelectPropPatch(cols, "4");
  check("numeric select coerces to Number", colsPatch !== undefined && (colsPatch as { columns: number }).columns === 4);
  check("numeric select reads back as string", readSelectPropValue(cols, { columns: 3 }) === "3");
  check("unset select reads as empty string", readSelectPropValue(cols, {}) === "");
}

// 4. Toggle builder + default-aware read.
{
  const showIcon = getWidgetDesignProps("alert").find((c) => c.id === "alert_showIcon") as DesignPropToggle;
  check("toggle build writes boolean", JSON.stringify(buildTogglePropPatch(showIcon, false)) === JSON.stringify({ showIcon: false }));
  check("toggle read falls back to default (true)", readTogglePropValue(showIcon, {}) === true);
  check("toggle read honors explicit false", readTogglePropValue(showIcon, { showIcon: false }) === false);

  const fullWidth = getWidgetDesignProps("button").find((c) => c.id === "button_fullWidth") as DesignPropToggle;
  check("toggle default false read", readTogglePropValue(fullWidth, {}) === false);
}

// 4b. Number builder — clamp, snap-to-step, clear, and default-aware read (D3).
{
  const opacity = getWidgetDesignProps("shape").find((c) => c.id === "shape_opacity") as DesignPropNumber;
  check("number build clamps above max", JSON.stringify(buildNumberPropPatch(opacity, 999)) === JSON.stringify({ opacity: 100 }));
  check("number build clamps below min", JSON.stringify(buildNumberPropPatch(opacity, -50)) === JSON.stringify({ opacity: 0 }));
  check("number build snaps to step", JSON.stringify(buildNumberPropPatch(opacity, 42)) === JSON.stringify({ opacity: 40 }));
  check("number build clears on undefined", JSON.stringify(buildNumberPropPatch(opacity, undefined)) === JSON.stringify({ opacity: undefined }));
  check("number read falls back to default", readNumberPropValue(opacity, {}) === 100);
  check("number read honors stored value", readNumberPropValue(opacity, { opacity: 35 }) === 35);

  const max = getWidgetDesignProps("rating").find((c) => c.id === "rating_max") as DesignPropNumber;
  check("rating max clamps to 10", JSON.stringify(buildNumberPropPatch(max, 20)) === JSON.stringify({ max: 10 }));
  check("rating max default read is 5", readNumberPropValue(max, {}) === 5);
}

// 5. A built patch merges into props without disturbing siblings (undoable path).
{
  const section = createDefaultGridSection();
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [section],
  };
  const added = addWidgetToTargetSection(layout, section.id, "button");
  const widget = added.layout.sections[0]!.widgets[0]!;
  const labelBefore = (widget.props as { label: string }).label;

  const style = getWidgetDesignProps("button").find((c) => c.id === "button_buttonStyle") as DesignPropSelect;
  const patch = buildSelectPropPatch(style, "soft")!;
  const next = updateWidgetProps(added.layout, widget.id, patch as never);
  const nextWidget = next.sections[0]!.widgets[0]!;
  check("patch sets buttonStyle", (nextWidget.props as { buttonStyle?: string }).buttonStyle === "soft");
  check("patch leaves sibling props (label) intact", (nextWidget.props as { label: string }).label === labelBefore);
}

// 6. hasWidgetDesignProps reflects the registry; uncovered widgets return empty.
check("image has widget-specific design props", hasWidgetDesignProps("image"));
check("heading has no widget-specific design props", !hasWidgetDesignProps("heading"));
check("spacer has no widget-specific design props", getWidgetDesignProps("spacer").length === 0);

if (failures > 0) {
  console.error(`\n${failures} widget design props assertion(s) failed.`);
  process.exit(1);
}
console.log("widget design props assertions passed");
