import {
  isWidgetHiddenOnBreakpoint,
  getPublicBreakpointClass,
  mergeWidgetAdvanced,
} from "./widget-advanced";
import { normalizeDesignAdvanced } from "./design-style";
import type { WidgetInstance } from "./schema";
import type { DesignAdvanced, DesignVisibility } from "./design-style";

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

// ============================================================================
// Widget Advanced Assertion Suite (X8F)
// ============================================================================

console.log("Running widget advanced assertions...");

// Minimal WidgetInstance builder for assertions.
function makeWidget(advanced?: DesignAdvanced): WidgetInstance {
  return {
    id: "test-id",
    type: "heading",
    props: { text: "Test", level: "h2" },
    advanced,
  };
}

// ----------------------------------------------------------------------------
// 1. isWidgetHiddenOnBreakpoint — no advanced → visible everywhere
// ----------------------------------------------------------------------------

const noAdvancedWidget = makeWidget();
assertEqual(
  "no advanced / desktop visible",
  isWidgetHiddenOnBreakpoint(noAdvancedWidget, "desktop"),
  false,
);
assertEqual(
  "no advanced / tablet visible",
  isWidgetHiddenOnBreakpoint(noAdvancedWidget, "tablet"),
  false,
);
assertEqual(
  "no advanced / mobile visible",
  isWidgetHiddenOnBreakpoint(noAdvancedWidget, "mobile"),
  false,
);

// ----------------------------------------------------------------------------
// 2. hideDesktop hides desktop only
// ----------------------------------------------------------------------------

const hideDesktopWidget = makeWidget({ visibility: { hideDesktop: true } });
assertEqual(
  "hideDesktop / desktop hidden",
  isWidgetHiddenOnBreakpoint(hideDesktopWidget, "desktop"),
  true,
);
assertEqual(
  "hideDesktop / tablet visible",
  isWidgetHiddenOnBreakpoint(hideDesktopWidget, "tablet"),
  false,
);
assertEqual(
  "hideDesktop / mobile visible",
  isWidgetHiddenOnBreakpoint(hideDesktopWidget, "mobile"),
  false,
);

// ----------------------------------------------------------------------------
// 3. hideTablet hides tablet only
// ----------------------------------------------------------------------------

const hideTabletWidget = makeWidget({ visibility: { hideTablet: true } });
assertEqual(
  "hideTablet / desktop visible",
  isWidgetHiddenOnBreakpoint(hideTabletWidget, "desktop"),
  false,
);
assertEqual(
  "hideTablet / tablet hidden",
  isWidgetHiddenOnBreakpoint(hideTabletWidget, "tablet"),
  true,
);
assertEqual(
  "hideTablet / mobile visible",
  isWidgetHiddenOnBreakpoint(hideTabletWidget, "mobile"),
  false,
);

// ----------------------------------------------------------------------------
// 4. hideMobile hides mobile only
// ----------------------------------------------------------------------------

const hideMobileWidget = makeWidget({ visibility: { hideMobile: true } });
assertEqual(
  "hideMobile / desktop visible",
  isWidgetHiddenOnBreakpoint(hideMobileWidget, "desktop"),
  false,
);
assertEqual(
  "hideMobile / tablet visible",
  isWidgetHiddenOnBreakpoint(hideMobileWidget, "tablet"),
  false,
);
assertEqual(
  "hideMobile / mobile hidden",
  isWidgetHiddenOnBreakpoint(hideMobileWidget, "mobile"),
  true,
);

// ----------------------------------------------------------------------------
// 5. Combinations work
// ----------------------------------------------------------------------------

const hideAllWidget = makeWidget({
  visibility: { hideDesktop: true, hideTablet: true, hideMobile: true },
});
assertEqual(
  "hide all / desktop hidden",
  isWidgetHiddenOnBreakpoint(hideAllWidget, "desktop"),
  true,
);
assertEqual(
  "hide all / tablet hidden",
  isWidgetHiddenOnBreakpoint(hideAllWidget, "tablet"),
  true,
);
assertEqual(
  "hide all / mobile hidden",
  isWidgetHiddenOnBreakpoint(hideAllWidget, "mobile"),
  true,
);

const hideDesktopTabletWidget = makeWidget({
  visibility: { hideDesktop: true, hideTablet: true },
});
assertEqual(
  "hide desktop+tablet / mobile visible",
  isWidgetHiddenOnBreakpoint(hideDesktopTabletWidget, "mobile"),
  false,
);
assertEqual(
  "hide desktop+tablet / desktop hidden",
  isWidgetHiddenOnBreakpoint(hideDesktopTabletWidget, "desktop"),
  true,
);

// ----------------------------------------------------------------------------
// 6. Helper is defensive for malformed values
// ----------------------------------------------------------------------------

const malformedWidget = makeWidget({ visibility: { hideDesktop: "yes" as any } });
assertEqual(
  "malformed / non-boolean hideDesktop = false",
  isWidgetHiddenOnBreakpoint(malformedWidget, "desktop"),
  false,
);

// No visibility object
const noVisibilityWidget = makeWidget({ htmlId: "some-id" });
assertEqual(
  "no visibility / desktop visible",
  isWidgetHiddenOnBreakpoint(noVisibilityWidget, "desktop"),
  false,
);

// ----------------------------------------------------------------------------
// 7. Helper does not mutate input
// ----------------------------------------------------------------------------

const frozenVisibility: DesignVisibility = { hideDesktop: true };
Object.freeze(frozenVisibility);
const frozenWidget = makeWidget({ visibility: frozenVisibility });
Object.freeze(frozenWidget);
// This must not throw (no mutation attempt)
assertEqual(
  "no mutation / frozen widget",
  isWidgetHiddenOnBreakpoint(frozenWidget, "desktop"),
  true,
);

// ----------------------------------------------------------------------------
// 8. getPublicBreakpointClass — no visibility → default classes
// ----------------------------------------------------------------------------

assertEqual(
  "public class / mobile default",
  getPublicBreakpointClass("mobile", undefined),
  "block md:hidden",
);
assertEqual(
  "public class / tablet default",
  getPublicBreakpointClass("tablet", undefined),
  "hidden md:block lg:hidden",
);
assertEqual(
  "public class / desktop default",
  getPublicBreakpointClass("desktop", undefined),
  "hidden lg:block",
);

// Empty visibility object → default classes
assertEqual(
  "public class / empty visibility / mobile",
  getPublicBreakpointClass("mobile", {}),
  "block md:hidden",
);

// ----------------------------------------------------------------------------
// 9. getPublicBreakpointClass — hidden breakpoints → "hidden"
// ----------------------------------------------------------------------------

assertEqual(
  "public class / hideMobile → mobile hidden",
  getPublicBreakpointClass("mobile", { hideMobile: true }),
  "hidden",
);
assertEqual(
  "public class / hideTablet → tablet hidden",
  getPublicBreakpointClass("tablet", { hideTablet: true }),
  "hidden",
);
assertEqual(
  "public class / hideDesktop → desktop hidden",
  getPublicBreakpointClass("desktop", { hideDesktop: true }),
  "hidden",
);

// ----------------------------------------------------------------------------
// 10. getPublicBreakpointClass — other breakpoints unaffected
// ----------------------------------------------------------------------------

assertEqual(
  "public class / hideMobile → tablet unaffected",
  getPublicBreakpointClass("tablet", { hideMobile: true }),
  "hidden md:block lg:hidden",
);
assertEqual(
  "public class / hideDesktop → mobile unaffected",
  getPublicBreakpointClass("mobile", { hideDesktop: true }),
  "block md:hidden",
);

// ----------------------------------------------------------------------------
// 11. Public visibility classes are static strings (no dynamic interpolation)
// ----------------------------------------------------------------------------

// The classes must be members of a known safe set.
const SAFE_VISIBILITY_CLASSES = new Set([
  "block md:hidden",
  "hidden md:block lg:hidden",
  "hidden lg:block",
  "hidden",
]);

for (const breakpoint of ["mobile", "tablet", "desktop"] as const) {
  for (const vis of [
    undefined,
    {},
    { hideDesktop: true },
    { hideTablet: true },
    { hideMobile: true },
    { hideDesktop: true, hideTablet: true, hideMobile: true },
  ] as (DesignVisibility | undefined)[]) {
    const cls = getPublicBreakpointClass(breakpoint, vis);
    assertTrue(
      `public class / safe static string [${breakpoint}]`,
      SAFE_VISIBILITY_CLASSES.has(cls),
    );
  }
}

// ----------------------------------------------------------------------------
// 12. normalizeDesignAdvanced — valid visibility normalizes correctly
// ----------------------------------------------------------------------------

const normalized = normalizeDesignAdvanced({
  visibility: { hideDesktop: true, hideTablet: false, hideMobile: true },
});
// hideTablet: false is normalized away (emptyToUndefined does not remove false
// booleans — false is a valid non-undefined value). Let's test what we actually get.
assertTrue("normalize / result is defined", normalized !== undefined);
assertEqual(
  "normalize / hideDesktop preserved",
  normalized?.visibility?.hideDesktop,
  true,
);
assertEqual(
  "normalize / hideMobile preserved",
  normalized?.visibility?.hideMobile,
  true,
);

// ----------------------------------------------------------------------------
// 13. normalizeDesignAdvanced — non-boolean visibility fields are dropped
// ----------------------------------------------------------------------------

const badVis = normalizeDesignAdvanced({
  visibility: { hideDesktop: "yes" as any, hideTablet: 1 as any },
});
// Non-boolean values should be dropped by normalizeVisibility.
assertEqual(
  "normalize / non-boolean hideDesktop dropped",
  badVis?.visibility?.hideDesktop,
  undefined,
);
assertEqual(
  "normalize / non-boolean hideTablet dropped",
  badVis?.visibility?.hideTablet,
  undefined,
);
// The visibility group itself should collapse to undefined.
assertEqual(
  "normalize / empty visibility collapses",
  badVis?.visibility,
  undefined,
);

// ----------------------------------------------------------------------------
// 14. normalizeDesignAdvanced — empty visibility collapses away
// ----------------------------------------------------------------------------

const emptyVis = normalizeDesignAdvanced({ visibility: {} });
assertEqual(
  "normalize / empty visibility → undefined advanced",
  emptyVis,
  undefined,
);

// ----------------------------------------------------------------------------
// 15. mergeWidgetAdvanced — merges partial updates correctly
// ----------------------------------------------------------------------------

const base: DesignAdvanced = { visibility: { hideDesktop: true } };
const merged = mergeWidgetAdvanced(base, { visibility: { hideTablet: true } });
// Merging at the DesignAdvanced level — visibility is replaced by the update.
assertEqual(
  "mergeWidgetAdvanced / visibility replaced",
  merged?.visibility,
  { hideTablet: true },
);

// Merge with undefined clears the field.
const cleared = mergeWidgetAdvanced(base, { visibility: undefined });
assertEqual(
  "mergeWidgetAdvanced / visibility cleared collapses",
  cleared,
  undefined,
);

// Merge with nothing (undefined update) returns undefined (no existing).
const noBase = mergeWidgetAdvanced(undefined, { visibility: { hideMobile: true } });
assertEqual(
  "mergeWidgetAdvanced / no base / sets visibility",
  noBase?.visibility?.hideMobile,
  true,
);

// ----------------------------------------------------------------------------
// 16. advanced is sibling to props, not inside props
// ----------------------------------------------------------------------------

const sibling = makeWidget({ visibility: { hideDesktop: true } });
assertTrue(
  "advanced is sibling / 'advanced' key exists",
  "advanced" in sibling,
);
assertTrue(
  "advanced is sibling / 'props' key exists",
  "props" in sibling,
);
// advanced must not be inside props
const propsKeys = Object.keys(sibling.props);
assertTrue(
  "advanced is sibling / props does not contain advanced",
  !propsKeys.includes("advanced"),
);

// ----------------------------------------------------------------------------
// 17. Existing widget without advanced remains valid
// ----------------------------------------------------------------------------

const legacyWidget: WidgetInstance = {
  id: "legacy",
  type: "text",
  props: { text: "Hello" },
};
assertEqual(
  "legacy widget / no advanced field",
  legacyWidget.advanced,
  undefined,
);
assertEqual(
  "legacy widget / visible on all breakpoints",
  isWidgetHiddenOnBreakpoint(legacyWidget, "desktop"),
  false,
);
assertEqual(
  "legacy widget / public class unchanged",
  getPublicBreakpointClass("desktop", legacyWidget.advanced?.visibility),
  "hidden lg:block",
);

console.log("✓ Widget advanced assertions passed successfully.");
