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
import { normalizeSectionAnchorId } from "./section-style";
import { widgetRegistry } from "./widgets";
import type { CardsWidgetProps, GridPageLayout, WidgetPlacement } from "./schema";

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
    "dynamicField",
    "nav",
    "cards",
    "componentInstance",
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
  assertEqual("divider default colSpan", widgetRegistry.divider.defaultPlacement.colSpan, 12);
  assertEqual("divider default rowSpan", widgetRegistry.divider.defaultPlacement.rowSpan, 1);
  assertEqual("spacer default colSpan", widgetRegistry.spacer.defaultPlacement.colSpan, 12);
  // X7K-Fix: Spacer is frame-size-driven; default rowSpan 2 gives visible,
  // resizable starting space (the author controls final height in the editor).
  assertEqual("spacer default rowSpan", widgetRegistry.spacer.defaultPlacement.rowSpan, 2);
  assertEqual("icon default colSpan", widgetRegistry.icon.defaultPlacement.colSpan, 2);
  assertEqual("icon default rowSpan", widgetRegistry.icon.defaultPlacement.rowSpan, 2);
  assertEqual("dynamicField default colSpan", widgetRegistry.dynamicField.defaultPlacement.colSpan, 6);
  assertEqual("dynamicField default rowSpan", widgetRegistry.dynamicField.defaultPlacement.rowSpan, 2);
  assertEqual("nav default colSpan", widgetRegistry.nav.defaultPlacement.colSpan, 12);
  assertEqual("nav default rowSpan", widgetRegistry.nav.defaultPlacement.rowSpan, 2);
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

  const withDynamicField = addWidgetToTargetSection(layout, sectionId, "dynamicField");
  const dfId = withDynamicField.widgetId;
  const clampedDf = updateWidgetPlacement({
    layout: withDynamicField.layout,
    widgetId: dfId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 1, rowSpan: 99 },
  });
  const dfSection = clampedDf.sections.find((s) => s.id === sectionId)!;
  const dfPlacement = (dfSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === dfId,
  )!;
  assertEqual("dynamicField constraint / min colSpan", dfPlacement.colSpan, 2);
  assertEqual("dynamicField constraint / max rowSpan", dfPlacement.rowSpan, 6);

  // nav: clamp to minColSpan=4, maxRowSpan=4
  const withNav = addWidgetToTargetSection(layout, sectionId, "nav");
  const navId = withNav.widgetId;
  const clampedNav = updateWidgetPlacement({
    layout: withNav.layout,
    widgetId: navId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 1, rowSpan: 99 },
  });
  const navSection = clampedNav.sections.find((s) => s.id === sectionId)!;
  const navPlacement = (navSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === navId,
  )!;
  assertEqual("nav constraint / min colSpan", navPlacement.colSpan, 4);
  assertEqual("nav constraint / max rowSpan", navPlacement.rowSpan, 4);
}

// ---------------------------------------------------------------------------
// 9. normalizeSectionAnchorId — anchor ID normalization helper
// ---------------------------------------------------------------------------

{
  // Valid simple anchors pass through unchanged.
  assertEqual("anchor / 'manifesto'", normalizeSectionAnchorId("manifesto"), "manifesto");
  assertEqual("anchor / 'contact'", normalizeSectionAnchorId("contact"), "contact");
  assertEqual("anchor / 'projects'", normalizeSectionAnchorId("projects"), "projects");
  assertEqual("anchor / 'my-section'", normalizeSectionAnchorId("my-section"), "my-section");
  assertEqual("anchor / 'section_1'", normalizeSectionAnchorId("section_1"), "section_1");

  // Leading '#' is stripped.
  assertEqual("anchor / '#contact'", normalizeSectionAnchorId("#contact"), "contact");
  assertEqual("anchor / '#manifesto'", normalizeSectionAnchorId("#manifesto"), "manifesto");

  // Uppercase is lowercased.
  assertEqual("anchor / 'Manifesto'", normalizeSectionAnchorId("Manifesto"), "manifesto");
  assertEqual("anchor / 'MySection'", normalizeSectionAnchorId("MySection"), "mysection");

  // Spaces are converted to hyphens.
  assertEqual("anchor / ' my section '", normalizeSectionAnchorId(" my section "), "my-section");
  assertEqual("anchor / 'my  section'", normalizeSectionAnchorId("my  section"), "my-section");

  // Combined: '#' + spaces + uppercase.
  assertEqual("anchor / '#My Section'", normalizeSectionAnchorId("#My Section"), "my-section");

  // Invalid characters are stripped.
  assertEqual("anchor / 'hello!'", normalizeSectionAnchorId("hello!"), "hello");
  assertEqual("anchor / 'a/b/c'", normalizeSectionAnchorId("a/b/c"), "abc");

  // javascript: scheme is defanged (dangerous chars removed, not a valid HTML id anyway).
  const jsResult = normalizeSectionAnchorId("javascript:alert(1)");
  assertTrue("anchor / javascript: scheme is not undefined or safe", jsResult === undefined || !/[:()]/.test(jsResult));

  // data: scheme is defanged.
  const dataResult = normalizeSectionAnchorId("data:text/html,x");
  assertTrue("anchor / data: scheme has no colon or comma", dataResult === undefined || !/:/.test(dataResult));

  // Non-ASCII characters are stripped.
  const nonAsciiAnchor = "\u05de\u05e0\u05d9\u05e4\u05e1\u05d8";
  assertEqual("anchor / non-ASCII is stripped", normalizeSectionAnchorId(nonAsciiAnchor), undefined);
  assertEqual("anchor / mixed non-ASCII+ASCII", normalizeSectionAnchorId(`section-${nonAsciiAnchor}`), "section");

  // Empty / whitespace / null / undefined all return undefined.
  assertEqual("anchor / empty string", normalizeSectionAnchorId(""), undefined);
  assertEqual("anchor / whitespace only", normalizeSectionAnchorId("   "), undefined);
  assertEqual("anchor / null", normalizeSectionAnchorId(null), undefined);
  assertEqual("anchor / undefined", normalizeSectionAnchorId(undefined), undefined);

  // Only '#' returns undefined.
  assertEqual("anchor / only '#'", normalizeSectionAnchorId("#"), undefined);
  assertEqual("anchor / '# '", normalizeSectionAnchorId("# "), undefined);

  // Leading/trailing hyphens are stripped.
  assertEqual("anchor / leading hyphen", normalizeSectionAnchorId("-section"), "section");
  assertEqual("anchor / trailing hyphen", normalizeSectionAnchorId("section-"), "section");

  // Truncation: input longer than 80 chars.
  const longInput = "a".repeat(100);
  const longResult = normalizeSectionAnchorId(longInput);
  assertTrue("anchor / truncated to max 80 chars", (longResult?.length ?? 0) <= 80);
  assertTrue("anchor / non-empty after truncation", !!longResult);
}

// ---------------------------------------------------------------------------
// 11. Nav widget — default props and all-breakpoint placements
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();
  const result = addWidgetToTargetSection(layout, sectionId, "nav");
  const section = result.layout.sections.find((s) => s.id === sectionId)!;
  const widgetId = result.widgetId;

  // Widget created with correct type.
  assertEqual("nav / widget type", section.widgets[0]!.type, "nav");

  // Default props: title is a non-empty string.
  const props = section.widgets[0]!.props as {
    title?: string;
    links?: Array<{ label: string; href: string }>;
    layout?: string;
  };
  assertTrue("nav / default title is non-empty string", typeof props.title === "string" && props.title.length > 0);

  // Default props: links is a non-empty array.
  assertTrue("nav / default links is array", Array.isArray(props.links));
  assertTrue("nav / default links non-empty", (props.links ?? []).length > 0);

  // Default props: each link has label and href.
  for (const link of props.links ?? []) {
    assertTrue("nav / link has label", typeof link.label === "string");
    assertTrue("nav / link has href", typeof link.href === "string");
  }

  // Default props: layout is "horizontal".
  assertEqual("nav / default layout", props.layout, "horizontal");

  // All three breakpoints receive a placement.
  assertTrue(
    "nav / desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "nav / tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "nav / mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === widgetId),
  );

  // No raw RGL fields (x/y/w/h) on any placement.
  const allPlacements = [
    ...(section.layouts.desktop ?? []),
    ...(section.layouts.tablet ?? []),
    ...(section.layouts.mobile ?? []),
  ].filter((p) => p.widgetId === widgetId);

  for (const p of allPlacements) {
    const raw = p as Record<string, unknown>;
    assertTrue("nav / no raw x field", !("x" in raw));
    assertTrue("nav / no raw y field", !("y" in raw));
    assertTrue("nav / no raw w field", !("w" in raw));
    assertTrue("nav / no raw h field", !("h" in raw));
  }

  // Default colSpan is 12 (full width).
  const desktopP = (section.layouts.desktop ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertEqual("nav / default desktop colSpan", desktopP.colSpan, 12);

  // Tablet colSpan is clamped to ≤ 8.
  const tabletP = (section.layouts.tablet ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "nav / tablet colSpan <= 8",
    tabletP.col + tabletP.colSpan - 1 <= 8,
  );

  // Mobile colSpan is clamped to ≤ 4.
  const mobileP = (section.layouts.mobile ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue(
    "nav / mobile colSpan <= 4",
    mobileP.col + mobileP.colSpan - 1 <= 4,
  );
}

// ---------------------------------------------------------------------------
// 12. cards widget — default props and registry constraints
// ---------------------------------------------------------------------------

{
  const { layout, sectionId } = makeFixture();
  const result = addWidgetToTargetSection(layout, sectionId, "cards");
  const section = result.layout.sections.find((s) => s.id === sectionId)!;
  const widgetId = result.widgetId;

  // Widget type.
  assertEqual("cards / widget type", section.widgets[0]!.type, "cards");

  // Default props shape.
  const props = section.widgets[0]!.props as CardsWidgetProps;
  assertTrue("cards / default title is string", typeof props.title === "string");
  assertTrue("cards / default title non-empty", (props.title?.length ?? 0) > 0);
  assertTrue("cards / default items is array", Array.isArray(props.items));
  assertTrue("cards / default items non-empty", (props.items?.length ?? 0) > 0);
  assertTrue("cards / default columns is number", typeof props.columns === "number");
  assertTrue("cards / default columns in range", [2, 3, 4].includes(props.columns ?? 0));
  assertEqual("cards / default columns is 3", props.columns, 3);

  // Default items: each has a title.
  for (const item of props.items ?? []) {
    assertTrue("cards / default item has title string", typeof item.title === "string");
    assertTrue("cards / default item title non-empty", item.title.length > 0);
  }

  // Registry spot-checks.
  assertEqual("cards / registry colSpan", widgetRegistry.cards.defaultPlacement.colSpan, 12);
  assertEqual("cards / registry rowSpan", widgetRegistry.cards.defaultPlacement.rowSpan, 6);
  assertEqual("cards / constraint minColSpan", widgetRegistry.cards.constraints.minColSpan, 4);
  assertEqual("cards / constraint maxColSpan", widgetRegistry.cards.constraints.maxColSpan, 12);
  assertEqual("cards / constraint minRowSpan", widgetRegistry.cards.constraints.minRowSpan, 3);
  assertEqual("cards / constraint maxRowSpan", widgetRegistry.cards.constraints.maxRowSpan, 20);

  // All three breakpoints get a placement.
  assertTrue(
    "cards / desktop placement exists",
    (section.layouts.desktop ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "cards / tablet placement exists",
    (section.layouts.tablet ?? []).some((p) => p.widgetId === widgetId),
  );
  assertTrue(
    "cards / mobile placement exists",
    (section.layouts.mobile ?? []).some((p) => p.widgetId === widgetId),
  );

  // No raw RGL fields on any placement.
  const allPlacements = [
    ...(section.layouts.desktop ?? []),
    ...(section.layouts.tablet ?? []),
    ...(section.layouts.mobile ?? []),
  ].filter((p) => p.widgetId === widgetId);

  for (const p of allPlacements) {
    const raw = p as Record<string, unknown>;
    assertTrue("cards / no raw x field", !("x" in raw));
    assertTrue("cards / no raw y field", !("y" in raw));
    assertTrue("cards / no raw w field", !("w" in raw));
    assertTrue("cards / no raw h field", !("h" in raw));
  }

  // Default desktop colSpan is 12.
  const desktopP = (section.layouts.desktop ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertEqual("cards / default desktop colSpan", desktopP.colSpan, 12);

  // Tablet colSpan is ≤ 8.
  const tabletPc = (section.layouts.tablet ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue("cards / tablet colSpan <= 8", tabletPc.col + tabletPc.colSpan - 1 <= 8);

  // Mobile colSpan is ≤ 4.
  const mobilePc = (section.layouts.mobile ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertTrue("cards / mobile colSpan <= 4", mobilePc.col + mobilePc.colSpan - 1 <= 4);

  // Constraint clamping: colSpan below minimum is raised to minColSpan=4.
  const clampedCards = updateWidgetPlacement({
    layout: result.layout,
    widgetId,
    breakpoint: "desktop",
    nextPlacement: { colSpan: 1, rowSpan: 99 },
  });
  const clampedSection = clampedCards.sections.find((s) => s.id === sectionId)!;
  const clampedP = (clampedSection.layouts.desktop ?? []).find(
    (p) => p.widgetId === widgetId,
  )!;
  assertEqual("cards / clamp min colSpan → 4", clampedP.colSpan, 4);
  assertEqual("cards / clamp max rowSpan → 20", clampedP.rowSpan, 20);
}

// ---------------------------------------------------------------------------
// addWidgetToTargetSection — exact-drop cell placement (Phase C1a)
// ---------------------------------------------------------------------------

{
  const type = "heading" as const;
  const span = widgetRegistry[type].defaultPlacement;

  // Drop at an explicit desktop cell → that breakpoint honors col/row.
  {
    const { layout, sectionId } = makeFixture();
    const dropped = addWidgetToTargetSection(layout, sectionId, type, {
      breakpoint: "desktop",
      col: 4,
      row: 3,
    });
    const sec = dropped.layout.sections.find((s) => s.id === sectionId)!;
    const desk = (sec.layouts.desktop ?? []).find(
      (p) => p.widgetId === dropped.widgetId,
    )!;
    assertEqual("dropCell / desktop col honored", desk.col, 4);
    assertEqual("dropCell / desktop row honored", desk.row, 3);

    // Non-dropped breakpoints keep their own (default, row-1 in an empty section)
    // placement — they do NOT inherit the desktop drop row.
    const tab = (sec.layouts.tablet ?? []).find(
      (p) => p.widgetId === dropped.widgetId,
    )!;
    assertEqual("dropCell / tablet stays default row 1", tab.row, 1);
  }

  // Far-right drop is clamped so the widget fits within the 12 desktop columns.
  {
    const { layout, sectionId } = makeFixture();
    const droppedRight = addWidgetToTargetSection(layout, sectionId, type, {
      breakpoint: "desktop",
      col: 99,
      row: 1,
    });
    const sec = droppedRight.layout.sections.find((s) => s.id === sectionId)!;
    const desk = (sec.layouts.desktop ?? []).find(
      (p) => p.widgetId === droppedRight.widgetId,
    )!;
    assertTrue(
      "dropCell / far-right clamped within grid",
      desk.col + desk.colSpan - 1 <= 12,
    );
  }

  // Without a dropCell, placement is unchanged (registry default column).
  {
    const { layout, sectionId } = makeFixture();
    const appended = addWidgetToTargetSection(layout, sectionId, type);
    const sec = appended.layout.sections.find((s) => s.id === sectionId)!;
    const desk = (sec.layouts.desktop ?? []).find(
      (p) => p.widgetId === appended.widgetId,
    )!;
    assertEqual("no dropCell / desktop col = registry default", desk.col, span.col);
  }
}
