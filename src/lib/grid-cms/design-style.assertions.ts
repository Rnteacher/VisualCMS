/**
 * Regression guard for the shared DesignStyle / DesignAdvanced foundation.
 *
 * Runnable with:
 *   npx tsx src/lib/grid-cms/design-style.assertions.ts
 *
 * No React, no renderer wiring, no RGL.
 */

import {
  normalizeDesignAdvanced,
  normalizeDesignBoxSpacing,
  normalizeDesignClassName,
  normalizeDesignSpacingBox,
  normalizeDesignStyle,
  validateDesignAdvanced,
  validateDesignStyle,
  type DesignAdvanced,
  type DesignStyle,
} from "./design-style";
import { createDefaultGridPageLayout, createDefaultGridSection } from "./defaults";
import {
  addWidgetToTargetSection,
  duplicateWidgetInLayout,
} from "./editor-utils";
import { normalizeGridPageLayout } from "./validate";
import type { GridPageLayout, WidgetInstance } from "./schema";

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

function assertValidationOk(
  label: string,
  result: ReturnType<typeof validateDesignStyle | typeof validateDesignAdvanced>,
): void {
  if (!result.ok) {
    throw new Error(`FAIL [${label}]: expected ok, got ${result.errors.join("; ")}`);
  }
}

function assertValidationFails(
  label: string,
  result: ReturnType<typeof validateDesignStyle | typeof validateDesignAdvanced>,
): void {
  if (result.ok) {
    throw new Error(`FAIL [${label}]: expected validation errors`);
  }
}

// ---------------------------------------------------------------------------
// 1. Absent values are valid and normalize to undefined.
// ---------------------------------------------------------------------------

{
  assertEqual("style / undefined normalizes away", normalizeDesignStyle(undefined), undefined);
  assertEqual("style / null normalizes away", normalizeDesignStyle(null), undefined);
  assertEqual("advanced / undefined normalizes away", normalizeDesignAdvanced(undefined), undefined);
  assertEqual("advanced / null normalizes away", normalizeDesignAdvanced(null), undefined);
  assertValidationOk("style / undefined validates", validateDesignStyle(undefined));
  assertValidationOk("advanced / undefined validates", validateDesignAdvanced(undefined));
}

// ---------------------------------------------------------------------------
// 2. Valid DesignStyle token subset is preserved.
// ---------------------------------------------------------------------------

{
  const style: DesignStyle = {
    spacing: { margin: "sm", padding: "lg", gap: "md" },
    background: { colorToken: "surface" },
    typography: {
      fontToken: "heading",
      size: "2xl",
      weight: "semibold",
      lineHeight: "tight",
      textAlign: "center",
    },
    color: { textToken: "text", linkToken: "accent" },
    border: {
      width: "sm",
      colorToken: "border",
      style: "solid",
      radius: "lg",
    },
    shadow: "md",
    alignment: { horizontal: "stretch", vertical: "center", width: "full" },
  };

  assertEqual("style / valid tokens preserved", normalizeDesignStyle(style), style);
  assertValidationOk("style / valid tokens validate", validateDesignStyle(style));
}

// ---------------------------------------------------------------------------
// 3. Invalid or unknown DesignStyle fields are dropped by normalization and
//    rejected by strict validation.
// ---------------------------------------------------------------------------

{
  const raw = {
    spacing: { margin: "sm", padding: "24px", gap: "xl", rogue: "x" },
    background: { colorToken: "#fff" },
    color: { textToken: "mutedText" },
    shadow: "huge",
    customCss: "display:none",
  };

  assertEqual("style / invalid fields dropped", normalizeDesignStyle(raw), {
    spacing: { margin: "sm", gap: "xl" },
    color: { textToken: "mutedText" },
  });
  assertValidationFails("style / invalid fields fail validation", validateDesignStyle(raw));
}

// ---------------------------------------------------------------------------
// 4. Valid Advanced values are normalized through safe allowlists.
// ---------------------------------------------------------------------------

{
  const raw = {
    htmlId: "#Hero Section",
    className: "component-card unsafe:hover safe_token another-token",
    visibility: { hideDesktop: false, hideTablet: true },
    stacking: { zIndex: 10 },
    accessibility: { ariaLabel: "  Hero card  " },
  };

  const normalized: DesignAdvanced = {
    htmlId: "hero-section",
    className: "component-card safe_token another-token",
    visibility: { hideDesktop: false, hideTablet: true },
    stacking: { zIndex: 10 },
    accessibility: { ariaLabel: "Hero card" },
  };

  assertEqual("advanced / values normalize safely", normalizeDesignAdvanced(raw), normalized);
  assertValidationOk("advanced / normalized values validate", validateDesignAdvanced(normalized));
  assertValidationFails("advanced / raw unsafe values fail validation", validateDesignAdvanced(raw));
}

// ---------------------------------------------------------------------------
// 5. Class-name normalization keeps only bounded safe tokens.
// ---------------------------------------------------------------------------

{
  assertEqual(
    "className / unsafe tokens removed",
    normalizeDesignClassName("one two:hover three/four five"),
    "one five",
  );
  assertEqual(
    "className / empty unsafe list removed",
    normalizeDesignClassName("hover:bg-red-500 [color:red]"),
    undefined,
  );
}

// ---------------------------------------------------------------------------
// 6. Normalizers do not mutate their inputs.
// ---------------------------------------------------------------------------

{
  const rawStyle = {
    spacing: { margin: "sm", padding: "bad" },
    shadow: "lg",
  };
  const before = JSON.stringify(rawStyle);
  normalizeDesignStyle(rawStyle);
  assertEqual("style / input not mutated", JSON.stringify(rawStyle), before);

  const rawAdvanced = {
    htmlId: "#Bad Id",
    visibility: { hideMobile: true },
  };
  const advancedBefore = JSON.stringify(rawAdvanced);
  normalizeDesignAdvanced(rawAdvanced);
  assertEqual("advanced / input not mutated", JSON.stringify(rawAdvanced), advancedBefore);
}

// ---------------------------------------------------------------------------
// 7. Layout normalization leaves legacy widgets unchanged when fields are absent.
// ---------------------------------------------------------------------------

{
  const section = createDefaultGridSection();
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [section],
  };
  const withWidget = addWidgetToTargetSection(layout, section.id, "heading").layout;
  const before = JSON.stringify(withWidget);
  const normalized = normalizeGridPageLayout(withWidget);

  assertTrue("layout / absent fields preserve object identity", normalized === withWidget);
  assertEqual("layout / absent fields preserve JSON", JSON.stringify(normalized), before);
}

// ---------------------------------------------------------------------------
// 8. Layout normalization preserves valid design fields and drops invalid ones.
// ---------------------------------------------------------------------------

{
  const section = createDefaultGridSection();
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [section],
  };
  const withWidget = addWidgetToTargetSection(layout, section.id, "heading").layout;
  const widget = withWidget.sections[0]!.widgets[0] as unknown as Record<
    string,
    unknown
  >;

  widget.style = {
    spacing: { padding: "md", margin: "44px" },
    shadow: "sm",
  };
  widget.advanced = {
    htmlId: "#Section Title",
    visibility: { hideMobile: true, hideTablet: "no" },
    stacking: { zIndex: 101 },
  };

  const normalized = normalizeGridPageLayout(withWidget);
  const normalizedWidget = normalized.sections[0]!.widgets[0]!;

  assertEqual("layout / style normalized", normalizedWidget.style, {
    spacing: { padding: "md" },
    shadow: "sm",
  });
  assertEqual("layout / advanced normalized", normalizedWidget.advanced, {
    htmlId: "section-title",
    visibility: { hideMobile: true },
  });
}

// ---------------------------------------------------------------------------
// 9. Duplicating a widget preserves optional design metadata.
// ---------------------------------------------------------------------------

{
  const section = createDefaultGridSection();
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [section],
  };
  const withWidget = addWidgetToTargetSection(layout, section.id, "button").layout;
  const source = withWidget.sections[0]!.widgets[0]!;
  source.style = { spacing: { padding: "sm" }, alignment: { horizontal: "center" } };
  source.advanced = { htmlId: "primary-action", visibility: { hideMobile: false } };

  const duplicated = duplicateWidgetInLayout(withWidget, source.id);
  assertTrue("duplicate / result exists", duplicated !== null);

  const dupe = duplicated!.layout.sections[0]!.widgets.find(
    (widget) => widget.id === duplicated!.widgetId,
  )!;

  assertEqual("duplicate / style preserved", dupe.style, source.style);
  assertEqual("duplicate / advanced preserved", dupe.advanced, source.advanced);
}

// ---------------------------------------------------------------------------
// 10. Numeric box spacing (spacingBox.padding) — Phase X8H.
// ---------------------------------------------------------------------------

// 10a. Linked padding normalization: all sides + linked flag + px unit.
assertEqual(
  "spacingBox / linked padding",
  normalizeDesignBoxSpacing({
    top: 16,
    right: 16,
    bottom: 16,
    left: 16,
    linked: true,
  }),
  { top: 16, right: 16, bottom: 16, left: 16, linked: true, unit: "px" },
);

// 10b. Per-side padding normalization (unlinked: no linked flag emitted).
assertEqual(
  "spacingBox / per-side padding",
  normalizeDesignBoxSpacing({ top: 8, bottom: 24 }),
  { top: 8, bottom: 24, unit: "px" },
);

// 10c. Invalid numbers (NaN / Infinity) are dropped per-side.
assertEqual(
  "spacingBox / invalid numbers dropped",
  normalizeDesignBoxSpacing({ top: Number.NaN, right: Infinity, bottom: 10 }),
  { bottom: 10, unit: "px" },
);

// 10d. Out-of-range values are clamped to [0, 200].
assertEqual(
  "spacingBox / clamp high and low",
  normalizeDesignBoxSpacing({ top: 999, right: -50 }),
  { top: 200, right: 0, unit: "px" },
);

// 10e. Non-integer values round to the nearest integer.
assertEqual(
  "spacingBox / rounds floats",
  normalizeDesignBoxSpacing({ left: 12.6 }),
  { left: 13, unit: "px" },
);

// 10f. String CSS values are rejected (dropped), not parsed.
assertEqual(
  "spacingBox / string css rejected",
  normalizeDesignBoxSpacing({ top: "10px", right: "1rem", bottom: "calc(1px)" }),
  undefined,
);

// 10g. Unsafe units / extra keys do not survive; only sides + linked + unit kept.
assertEqual(
  "spacingBox / unsafe unit dropped, px forced",
  normalizeDesignBoxSpacing({ top: 10, unit: "rem", foo: "bar" } as never),
  { top: 10, unit: "px" },
);

// 10h. Empty padding collapses to undefined (no sides → unset).
assertEqual(
  "spacingBox / empty collapses",
  normalizeDesignBoxSpacing({ linked: true }),
  undefined,
);

// 10i. spacingBox wrapper collapses when padding is empty.
assertEqual(
  "spacingBox / wrapper collapses empty",
  normalizeDesignSpacingBox({ padding: {} }),
  undefined,
);

// 10j. normalizeDesignStyle integrates spacingBox alongside legacy spacing.
assertEqual(
  "style / spacingBox integrated with legacy token spacing",
  normalizeDesignStyle({
    spacing: { padding: "sm" },
    spacingBox: { padding: { top: 20, right: 20, bottom: 20, left: 20, linked: true } },
  }),
  {
    spacing: { padding: "sm" },
    spacingBox: {
      padding: { top: 20, right: 20, bottom: 20, left: 20, linked: true, unit: "px" },
    },
  },
);

// 10k. validateDesignStyle accepts a normalized spacingBox.
assertValidationOk(
  "validate / spacingBox ok",
  validateDesignStyle({
    spacingBox: { padding: { top: 16, bottom: 16, unit: "px" } },
  }),
);

// 10l. validateDesignStyle rejects out-of-range, string, and bad unit.
assertTrue(
  "validate / spacingBox rejects out-of-range",
  validateDesignStyle({ spacingBox: { padding: { top: 300 } } }).ok === false,
);
assertTrue(
  "validate / spacingBox rejects string side",
  validateDesignStyle({ spacingBox: { padding: { top: "10px" } } }).ok === false,
);
assertTrue(
  "validate / spacingBox rejects bad unit",
  validateDesignStyle({ spacingBox: { padding: { top: 10, unit: "rem" } } }).ok ===
    false,
);

// 10m. No mutation of the input object.
{
  const input = { padding: { top: 10, right: 10, bottom: 10, left: 10 } };
  const inputJson = JSON.stringify(input);
  normalizeDesignSpacingBox(input);
  assertEqual("spacingBox / no mutation", JSON.stringify(input), inputJson);
}

// 10n. Old token-based spacing without spacingBox still loads fine (no crash).
{
  const layout: GridPageLayout = {
    ...createDefaultGridPageLayout(),
    sections: [createDefaultGridSection()],
  };
  const withWidget = addWidgetToTargetSection(layout, layout.sections[0]!.id, "text").layout;
  withWidget.sections[0]!.widgets[0]!.style = { spacing: { padding: "md", margin: "sm" } } as DesignStyle;
  const normalized = normalizeGridPageLayout(withWidget);
  assertEqual(
    "spacingBox / legacy token spacing preserved",
    normalized.sections[0]!.widgets[0]!.style,
    { spacing: { margin: "sm", padding: "md" } },
  );
}

console.log("✓ Design style assertions passed successfully.");
