/**
 * editor-utils.assertions.ts
 *
 * Regression guard for editor-utils widget insertion behavior.
 *
 * This file is NOT imported by any runtime code. It exists solely to:
 *   - verify that the functions under test compile correctly (tsc)
 *   - provide runnable assertions that can be executed with a TS runner
 *     (e.g. `npx tsx src/lib/grid-cms/editor-utils.assertions.ts`)
 *
 * Convention mirrors src/lib/grid-cms/adapters/rgl-adapter.assertions.ts.
 *
 * Session 62 fixed a bug where addWidgetToSection / addWidgetToTargetSection /
 * duplicateWidgetInLayout only populated layouts.desktop, leaving tablet and
 * mobile empty. Widgets therefore disappeared when the visual editor switched
 * breakpoints. The assertions here guard against that regression.
 *
 * No packages, no React, no RGL.
 */

import {
  addWidgetToSection,
  addWidgetToTargetSection,
  clampPlacementToColumnCount,
  duplicateWidgetInLayout,
  updateWidgetPlacement,
} from "./editor-utils";
import {
  createDefaultGridPageLayout,
  createDefaultGridSection,
} from "./defaults";
import { widgetRegistry } from "./widgets";
import type { GridPageLayout, WidgetPlacement } from "./schema";

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------

function assertEqual<T>(label: string, actual: T, expected: T): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(
      `FAIL [${label}]: expected ${expectedJson}, got ${actualJson}`,
    );
  }
}

function assertTrue(label: string, condition: boolean): void {
  if (!condition) {
    throw new Error(`FAIL [${label}]: condition was false`);
  }
}

// ---------------------------------------------------------------------------
// Shared fixture
// ---------------------------------------------------------------------------

/**
 * Returns a minimal layout containing one empty section — the shared starting
 * point for all assertions.
 */
function makeFixture(): { layout: GridPageLayout; sectionId: string } {
  const section = createDefaultGridSection();
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [section],
  };
  return { layout, sectionId: section.id };
}

// ---------------------------------------------------------------------------
// 1. addWidgetToSection — all three breakpoints receive a placement
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();
  const result = addWidgetToSection(layout, sectionId, "hero");
  const section = result.sections.find((s) => s.id === sectionId)!;

  // One widget was created.
  assertEqual("addWidgetToSection / widget count", section.widgets.length, 1);

  const widgetId = section.widgets[0]!.id;

  // All three breakpoints contain an entry for the new widget.
  assertTrue(
    "addWidgetToSection / desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToSection / tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToSection / mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === widgetId),
  );

  // Tablet placement respects 8-column limit.
  const tabletP = (section.layouts.tablet ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "addWidgetToSection / tablet colSpan <= 8",
    tabletP.colSpan <= 8,
  );
  assertTrue(
    "addWidgetToSection / tablet col+colSpan-1 <= 8",
    tabletP.col + tabletP.colSpan - 1 <= 8,
  );

  // Mobile placement respects 4-column limit.
  const mobileP = (section.layouts.mobile ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "addWidgetToSection / mobile colSpan <= 4",
    mobileP.colSpan <= 4,
  );
  assertTrue(
    "addWidgetToSection / mobile col+colSpan-1 <= 4",
    mobileP.col + mobileP.colSpan - 1 <= 4,
  );
}

// ---------------------------------------------------------------------------
// 2. addWidgetToTargetSection — all three breakpoints receive a placement
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();
  const result = addWidgetToTargetSection(layout, sectionId, "cta");
  const section = result.layout.sections.find((s) => s.id === sectionId)!;

  // Widget was created and the returned widgetId matches.
  assertEqual(
    "addWidgetToTargetSection / widget count",
    section.widgets.length,
    1,
  );
  assertEqual(
    "addWidgetToTargetSection / returned widgetId matches widget",
    section.widgets[0]!.id,
    result.widgetId,
  );
  assertEqual(
    "addWidgetToTargetSection / returned sectionId matches",
    result.sectionId,
    sectionId,
  );

  const widgetId = result.widgetId;

  // All three breakpoints have a placement.
  assertTrue(
    "addWidgetToTargetSection / desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToTargetSection / tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToTargetSection / mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === widgetId),
  );

  // Column overflow check.
  const tabletP = (section.layouts.tablet ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "addWidgetToTargetSection / tablet col+colSpan-1 <= 8",
    tabletP.col + tabletP.colSpan - 1 <= 8,
  );

  const mobileP = (section.layouts.mobile ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "addWidgetToTargetSection / mobile col+colSpan-1 <= 4",
    mobileP.col + mobileP.colSpan - 1 <= 4,
  );
}

// ---------------------------------------------------------------------------
// 3. addWidgetToTargetSection — null sectionId falls back to first section
// ---------------------------------------------------------------------------

{
  const { layout } = makeFixture();
  const result = addWidgetToTargetSection(layout, null, "richText");
  const section = result.layout.sections.find(
    (s) => s.id === result.sectionId,
  )!;
  const widgetId = result.widgetId;

  assertTrue(
    "addWidgetToTargetSection (null sectionId) / desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToTargetSection (null sectionId) / tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "addWidgetToTargetSection (null sectionId) / mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === widgetId),
  );
}

// ---------------------------------------------------------------------------
// 4. duplicateWidgetInLayout — duplicate receives placements on all breakpoints
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();

  // Add an image widget to duplicate.
  const withWidget = addWidgetToSection(layout, sectionId, "image");
  const originalWidgetId = withWidget.sections
    .find((s) => s.id === sectionId)!
    .widgets[0]!.id;

  const dupeResult = duplicateWidgetInLayout(withWidget, originalWidgetId);
  assertTrue(
    "duplicateWidgetInLayout / result is not null",
    dupeResult !== null,
  );

  const section = dupeResult!.layout.sections.find((s) => s.id === sectionId)!;
  const dupeId = dupeResult!.widgetId;

  // Two widgets exist after duplication.
  assertEqual(
    "duplicateWidgetInLayout / widget count",
    section.widgets.length,
    2,
  );

  // Duplicate has a distinct id.
  assertTrue(
    "duplicateWidgetInLayout / duplicate id is distinct",
    dupeId !== originalWidgetId,
  );

  // Duplicate has placements on all three breakpoints.
  assertTrue(
    "duplicateWidgetInLayout / duplicate desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === dupeId),
  );
  assertTrue(
    "duplicateWidgetInLayout / duplicate tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === dupeId),
  );
  assertTrue(
    "duplicateWidgetInLayout / duplicate mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === dupeId),
  );

  // Original placements are still present after duplication.
  assertTrue(
    "duplicateWidgetInLayout / original desktop placement preserved",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === originalWidgetId),
  );
  assertTrue(
    "duplicateWidgetInLayout / original tablet placement preserved",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === originalWidgetId),
  );
  assertTrue(
    "duplicateWidgetInLayout / original mobile placement preserved",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === originalWidgetId),
  );

  // Column clamping on the duplicate.
  const tabletDupe = (section.layouts.tablet ?? []).find(
    (p) => p.widgetId === dupeId,
  )!;
  assertTrue(
    "duplicateWidgetInLayout / tablet col+colSpan-1 <= 8",
    tabletDupe.col + tabletDupe.colSpan - 1 <= 8,
  );

  const mobileDupe = (section.layouts.mobile ?? []).find(
    (p) => p.widgetId === dupeId,
  )!;
  assertTrue(
    "duplicateWidgetInLayout / mobile col+colSpan-1 <= 4",
    mobileDupe.col + mobileDupe.colSpan - 1 <= 4,
  );
}

// ---------------------------------------------------------------------------
// 5. clampPlacementToColumnCount
// ---------------------------------------------------------------------------

{
  // Full-width desktop placement (matches hero default: col=1, colSpan=12).
  const fullWidth: WidgetPlacement = {
    widgetId: "w-full",
    col: 1,
    row: 1,
    colSpan: 12,
    rowSpan: 2,
  };

  // Clamp to 8 columns.
  const clamped8 = clampPlacementToColumnCount(fullWidth, 8);
  assertEqual("clamp 12→8 / colSpan", clamped8.colSpan, 8);
  assertEqual("clamp 12→8 / col", clamped8.col, 1);
  assertTrue("clamp 12→8 / no overflow", clamped8.col + clamped8.colSpan - 1 <= 8);

  // Clamp to 4 columns.
  const clamped4 = clampPlacementToColumnCount(fullWidth, 4);
  assertEqual("clamp 12→4 / colSpan", clamped4.colSpan, 4);
  assertEqual("clamp 12→4 / col", clamped4.col, 1);
  assertTrue("clamp 12→4 / no overflow", clamped4.col + clamped4.colSpan - 1 <= 4);

  // Placement with column offset: col=6, colSpan=6 fits in 12 but overflows 8.
  // Expected for 8 cols: colSpan=min(6,8)=6, col=min(6, 8-6+1)=3.
  const offset: WidgetPlacement = {
    widgetId: "w-offset",
    col: 6,
    row: 2,
    colSpan: 6,
    rowSpan: 1,
  };
  const clampedOffset8 = clampPlacementToColumnCount(offset, 8);
  assertEqual("clamp offset / colSpan", clampedOffset8.colSpan, 6);
  assertEqual("clamp offset / col shifted left", clampedOffset8.col, 3);
  assertTrue(
    "clamp offset / no overflow",
    clampedOffset8.col + clampedOffset8.colSpan - 1 <= 8,
  );

  // Minimal single-cell placement must remain at col=1, colSpan=1 under any count.
  const minimal: WidgetPlacement = {
    widgetId: "w-min",
    col: 1,
    row: 1,
    colSpan: 1,
    rowSpan: 1,
  };
  const clampedMin = clampPlacementToColumnCount(minimal, 4);
  assertEqual("clamp minimal / colSpan", clampedMin.colSpan, 1);
  assertEqual("clamp minimal / col", clampedMin.col, 1);

  // row, rowSpan, and widgetId must be preserved unchanged.
  assertEqual("clamp preserves row", clamped8.row, fullWidth.row);
  assertEqual("clamp preserves rowSpan", clamped8.rowSpan, fullWidth.rowSpan);
  assertEqual("clamp preserves widgetId", clamped8.widgetId, fullWidth.widgetId);
}

// ---------------------------------------------------------------------------
// 6. Stacking — second widget is placed in a later row than the first
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();

  // Add two widgets of any type sequentially to the same section.
  const after1 = addWidgetToSection(layout, sectionId, "cta");
  const after2 = addWidgetToSection(after1, sectionId, "cta");
  const section = after2.sections.find((s) => s.id === sectionId)!;

  assertEqual("stacking / widget count", section.widgets.length, 2);

  const desktopPlacements = section.layouts.desktop ?? [];
  const tabletPlacements = section.layouts.tablet ?? [];
  const mobilePlacements = section.layouts.mobile ?? [];

  // Both placements exist on every breakpoint.
  assertEqual("stacking / desktop count", desktopPlacements.length, 2);
  assertEqual("stacking / tablet count", tabletPlacements.length, 2);
  assertEqual("stacking / mobile count", mobilePlacements.length, 2);

  // Second widget starts at or after the first widget ends (no overlap on desktop).
  const d1 = desktopPlacements[0]!;
  const d2 = desktopPlacements[1]!;
  assertTrue(
    "stacking / desktop second widget row >= first widget end row",
    d2.row >= d1.row + d1.rowSpan,
  );

  // Same for tablet.
  const t1 = tabletPlacements[0]!;
  const t2 = tabletPlacements[1]!;
  assertTrue(
    "stacking / tablet second widget row >= first widget end row",
    t2.row >= t1.row + t1.rowSpan,
  );

  // Same for mobile.
  const m1 = mobilePlacements[0]!;
  const m2 = mobilePlacements[1]!;
  assertTrue(
    "stacking / mobile second widget row >= first widget end row",
    m2.row >= m1.row + m1.rowSpan,
  );
}

// ---------------------------------------------------------------------------
// 7. Widget registry — default placement values (regression guard)
//    These assert the canonical defaults in widgets.ts so future edits to the
//    registry are caught by this suite before they affect the editor.
// ---------------------------------------------------------------------------

{
  // Each test adds a widget to a fresh empty layout so getNextRowForPlacements
  // returns 1 and the desktop placement col/colSpan/rowSpan matches the registry
  // default exactly.
  const WIDGET_TYPES = [
    "hero",
    "richText",
    "image",
    "cta",
    "heading",
    "text",
    "button",
  ] as const;

  for (const type of WIDGET_TYPES) {
    const { layout, sectionId } = makeFixture();
    const result = addWidgetToTargetSection(layout, sectionId, type);
    const section = result.layout.sections.find((s) => s.id === sectionId)!;
    const desktop = (section.layouts.desktop ?? []).find(
      (p) => p.widgetId === result.widgetId,
    )!;

    const reg = widgetRegistry[type].defaultPlacement;

    assertEqual(
      `registry default / ${type} / colSpan`,
      desktop.colSpan,
      reg.colSpan,
    );
    assertEqual(
      `registry default / ${type} / rowSpan`,
      desktop.rowSpan,
      reg.rowSpan,
    );
    // Constraints sanity: default must satisfy its own constraints.
    const { minColSpan, maxColSpan, minRowSpan, maxRowSpan } =
      widgetRegistry[type].constraints;
    assertTrue(
      `registry constraint / ${type} / colSpan >= minColSpan`,
      reg.colSpan >= minColSpan,
    );
    assertTrue(
      `registry constraint / ${type} / colSpan <= maxColSpan`,
      reg.colSpan <= maxColSpan,
    );
    assertTrue(
      `registry constraint / ${type} / rowSpan >= minRowSpan`,
      reg.rowSpan >= minRowSpan,
    );
    assertTrue(
      `registry constraint / ${type} / rowSpan <= maxRowSpan`,
      reg.rowSpan <= maxRowSpan,
    );
  }

  // Spot-check exact values for the four widget types.
  // Update these when the registry defaults are intentionally changed.
  assertEqual("hero default colSpan", widgetRegistry.hero.defaultPlacement.colSpan, 12);
  assertEqual("hero default rowSpan", widgetRegistry.hero.defaultPlacement.rowSpan, 4);
  assertEqual("richText default colSpan", widgetRegistry.richText.defaultPlacement.colSpan, 6);
  assertEqual("richText default rowSpan", widgetRegistry.richText.defaultPlacement.rowSpan, 3);
  assertEqual("image default colSpan", widgetRegistry.image.defaultPlacement.colSpan, 4);
  assertEqual("image default rowSpan", widgetRegistry.image.defaultPlacement.rowSpan, 4);
  assertEqual("cta default colSpan", widgetRegistry.cta.defaultPlacement.colSpan, 6);
  assertEqual("cta default rowSpan", widgetRegistry.cta.defaultPlacement.rowSpan, 3);
  assertEqual("heading default colSpan", widgetRegistry.heading.defaultPlacement.colSpan, 6);
  assertEqual("heading default rowSpan", widgetRegistry.heading.defaultPlacement.rowSpan, 2);
  assertEqual("text default colSpan", widgetRegistry.text.defaultPlacement.colSpan, 6);
  assertEqual("text default rowSpan", widgetRegistry.text.defaultPlacement.rowSpan, 3);
  assertEqual("button default colSpan", widgetRegistry.button.defaultPlacement.colSpan, 3);
  assertEqual("button default rowSpan", widgetRegistry.button.defaultPlacement.rowSpan, 2);
}

// ---------------------------------------------------------------------------
// 8. Atomic widget constraints â€” updateWidgetPlacement clamps new types
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();
  const withHeading = addWidgetToTargetSection(layout, sectionId, "heading");
  const headingId = withHeading.widgetId;

  const clampedHeading = updateWidgetPlacement({
    layout: withHeading.layout,
    widgetId: headingId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 1, rowSpan: 99 },
  });
  const headingSection = clampedHeading.sections.find((s) => s.id === sectionId)!;
  const headingPlacement = (headingSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === headingId,
  )!;
  assertEqual("heading constraint / min colSpan", headingPlacement.colSpan, 2);
  assertEqual("heading constraint / max rowSpan", headingPlacement.rowSpan, 6);

  const withText = addWidgetToTargetSection(layout, sectionId, "text");
  const textId = withText.widgetId;
  const clampedText = updateWidgetPlacement({
    layout: withText.layout,
    widgetId: textId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 1, rowSpan: 1 },
  });
  const textSection = clampedText.sections.find((s) => s.id === sectionId)!;
  const textPlacement = (textSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === textId,
  )!;
  assertEqual("text constraint / min colSpan", textPlacement.colSpan, 2);
  assertEqual("text constraint / min rowSpan", textPlacement.rowSpan, 2);

  const withButton = addWidgetToTargetSection(layout, sectionId, "button");
  const buttonId = withButton.widgetId;
  const clampedButton = updateWidgetPlacement({
    layout: withButton.layout,
    widgetId: buttonId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 12, rowSpan: 99 },
  });
  const buttonSection = clampedButton.sections.find((s) => s.id === sectionId)!;
  const buttonPlacement = (buttonSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === buttonId,
  )!;
  assertEqual("button constraint / max colSpan", buttonPlacement.colSpan, 6);
  assertEqual("button constraint / max rowSpan", buttonPlacement.rowSpan, 3);
}
