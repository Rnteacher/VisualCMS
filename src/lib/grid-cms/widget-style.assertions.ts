import {
  getWidgetStyleClassName,
  getWidgetInlineStyle,
  getWidgetSpacingStyle,
} from "./widget-style";
import type { DesignStyle } from "./design-style";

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
// Widget Style Assertion Suite
// ============================================================================

console.log("Running widget style assertions...");

// 1. Falsy/undefined style returns safe empty results
assertEqual("empty / style class", getWidgetStyleClassName(undefined), "");
assertEqual("empty / inline style", getWidgetInlineStyle(undefined), undefined);

// 2. Padding token mapping
assertEqual("padding / none", getWidgetStyleClassName({ spacing: { padding: "none" } }), "p-0");
assertEqual("padding / xs", getWidgetStyleClassName({ spacing: { padding: "xs" } }), "p-1");
assertEqual("padding / sm", getWidgetStyleClassName({ spacing: { padding: "sm" } }), "p-2");
assertEqual("padding / md", getWidgetStyleClassName({ spacing: { padding: "md" } }), "p-4");
assertEqual("padding / lg", getWidgetStyleClassName({ spacing: { padding: "lg" } }), "p-6");
assertEqual("padding / xl", getWidgetStyleClassName({ spacing: { padding: "xl" } }), "p-8");

// 3. Margin token mapping
assertEqual("margin / none", getWidgetStyleClassName({ spacing: { margin: "none" } }), "m-0");
assertEqual("margin / xs", getWidgetStyleClassName({ spacing: { margin: "xs" } }), "m-1");
assertEqual("margin / sm", getWidgetStyleClassName({ spacing: { margin: "sm" } }), "m-2");
assertEqual("margin / md", getWidgetStyleClassName({ spacing: { margin: "md" } }), "m-4");
assertEqual("margin / lg", getWidgetStyleClassName({ spacing: { margin: "lg" } }), "m-6");
assertEqual("margin / xl", getWidgetStyleClassName({ spacing: { margin: "xl" } }), "m-8");

// 4. Radius mapping
assertEqual("radius / none", getWidgetStyleClassName({ border: { radius: "none" } }), "rounded-none");
assertEqual("radius / sm", getWidgetStyleClassName({ border: { radius: "sm" } }), "rounded-sm");
assertEqual("radius / md", getWidgetStyleClassName({ border: { radius: "md" } }), "rounded-md");
assertEqual("radius / lg", getWidgetStyleClassName({ border: { radius: "lg" } }), "rounded-lg");
assertEqual("radius / xl", getWidgetStyleClassName({ border: { radius: "xl" } }), "rounded-xl");
assertEqual("radius / full", getWidgetStyleClassName({ border: { radius: "full" } }), "rounded-full");

// 5. Shadow mapping
assertEqual("shadow / none", getWidgetStyleClassName({ shadow: "none" }), "shadow-none");
assertEqual("shadow / sm", getWidgetStyleClassName({ shadow: "sm" }), "shadow-sm");
assertEqual("shadow / md", getWidgetStyleClassName({ shadow: "md" }), "shadow-md");
assertEqual("shadow / lg", getWidgetStyleClassName({ shadow: "lg" }), "shadow-lg");

// 6. Horizontal block alignment mapping
assertEqual("align / start", getWidgetStyleClassName({ alignment: { horizontal: "start" } }), "me-auto w-fit");
assertEqual("align / center", getWidgetStyleClassName({ alignment: { horizontal: "center" } }), "mx-auto w-fit");
assertEqual("align / end", getWidgetStyleClassName({ alignment: { horizontal: "end" } }), "ms-auto w-fit");
assertEqual("align / stretch", getWidgetStyleClassName({ alignment: { horizontal: "stretch" } }), "w-full");

// 7. Text alignment mapping
assertEqual("textAlign / start", getWidgetStyleClassName({ typography: { textAlign: "start" } }), "text-start");
assertEqual("textAlign / center", getWidgetStyleClassName({ typography: { textAlign: "center" } }), "text-center");
assertEqual("textAlign / end", getWidgetStyleClassName({ typography: { textAlign: "end" } }), "text-end");
assertEqual("textAlign / justify", getWidgetStyleClassName({ typography: { textAlign: "justify" } }), "text-justify");

// 8. Colors variables mappings
assertEqual(
  "colors / backgroundToken",
  getWidgetInlineStyle({ background: { colorToken: "primary" } }) as
    | Record<string, unknown>
    | undefined,
  {
    backgroundColor: "var(--cms-color-primary)",
    "--cms-widget-background-color": "var(--cms-color-primary)",
  }
);
assertEqual(
  "colors / textToken",
  getWidgetInlineStyle({ color: { textToken: "surface" } }) as
    | Record<string, unknown>
    | undefined,
  {
    color: "var(--cms-color-surface)",
    "--cms-widget-text-color": "var(--cms-color-surface)",
  }
);
assertEqual(
  "colors / combined colors",
  getWidgetInlineStyle({ background: { colorToken: "background" }, color: { textToken: "text" } }) as
    | Record<string, unknown>
    | undefined,
  {
    backgroundColor: "var(--cms-color-background)",
    "--cms-widget-background-color": "var(--cms-color-background)",
    color: "var(--cms-color-text)",
    "--cms-widget-text-color": "var(--cms-color-text)",
  }
);

// 9. Mixed valid combinations
const mixedStyle: DesignStyle = {
  spacing: { padding: "md", margin: "xs" },
  border: { radius: "lg" },
  shadow: "sm",
  alignment: { horizontal: "center" },
  typography: { textAlign: "start" },
};
assertEqual(
  "mixed style classes",
  getWidgetStyleClassName(mixedStyle),
  "p-4 m-1 rounded-lg shadow-sm mx-auto w-fit text-start"
);

// 10. Non-mutation check
const styleObject: DesignStyle = { shadow: "md" };
Object.freeze(styleObject);
assertEqual("no-mutation / class names", getWidgetStyleClassName(styleObject), "shadow-md");

// 11. Font size token mapping
assertEqual("fontSize / xs", getWidgetStyleClassName({ typography: { size: "xs" } }), "text-xs");
assertEqual("fontSize / sm", getWidgetStyleClassName({ typography: { size: "sm" } }), "text-sm");
assertEqual("fontSize / base", getWidgetStyleClassName({ typography: { size: "base" } }), "text-base");
assertEqual("fontSize / lg", getWidgetStyleClassName({ typography: { size: "lg" } }), "text-lg");
assertEqual("fontSize / xl", getWidgetStyleClassName({ typography: { size: "xl" } }), "text-xl");
assertEqual("fontSize / 2xl", getWidgetStyleClassName({ typography: { size: "2xl" } }), "text-2xl");
assertEqual("fontSize / 3xl", getWidgetStyleClassName({ typography: { size: "3xl" } }), "text-3xl");

// 12. Font weight token mapping
assertEqual("fontWeight / normal", getWidgetStyleClassName({ typography: { weight: "normal" } }), "font-normal");
assertEqual("fontWeight / medium", getWidgetStyleClassName({ typography: { weight: "medium" } }), "font-medium");
assertEqual("fontWeight / semibold", getWidgetStyleClassName({ typography: { weight: "semibold" } }), "font-semibold");
assertEqual("fontWeight / bold", getWidgetStyleClassName({ typography: { weight: "bold" } }), "font-bold");

// 13. Line height token mapping
assertEqual("lineHeight / tight", getWidgetStyleClassName({ typography: { lineHeight: "tight" } }), "leading-tight");
assertEqual("lineHeight / normal", getWidgetStyleClassName({ typography: { lineHeight: "normal" } }), "leading-normal");
assertEqual("lineHeight / relaxed", getWidgetStyleClassName({ typography: { lineHeight: "relaxed" } }), "leading-relaxed");

// 14. fontToken maps only to allowlisted CSS variables
assertEqual(
  "fontToken / heading",
  getWidgetInlineStyle({ typography: { fontToken: "heading" } }),
  { fontFamily: "var(--cms-font-heading, inherit)" },
);
assertEqual(
  "fontToken / body",
  getWidgetInlineStyle({ typography: { fontToken: "body" } }),
  { fontFamily: "var(--cms-font-body, inherit)" },
);

// 15. fontToken does not appear in className (it's inline only)
assertEqual(
  "fontToken / not in className",
  getWidgetStyleClassName({ typography: { fontToken: "heading" } }),
  "",
);

// 16. Mixed typography + existing X8D styles combine correctly
const mixedTypography: DesignStyle = {
  spacing: { padding: "sm" },
  shadow: "md",
  typography: {
    size: "lg",
    weight: "semibold",
    lineHeight: "relaxed",
    textAlign: "center",
  },
};
assertEqual(
  "mixed typography + X8D classes",
  getWidgetStyleClassName(mixedTypography),
  "p-2 shadow-md text-center text-lg font-semibold leading-relaxed",
);

// 17. fontToken + textColor combined inline style
assertEqual(
  "fontToken + textColor inline",
  getWidgetInlineStyle({
    typography: { fontToken: "body" },
    color: { textToken: "primary" },
  }) as Record<string, unknown> | undefined,
  {
    color: "var(--cms-color-primary)",
    "--cms-widget-text-color": "var(--cms-color-primary)",
    fontFamily: "var(--cms-font-body, inherit)",
  },
);

// 18. Absent typography fields produce no output
assertEqual("no typography fields / class", getWidgetStyleClassName({ typography: {} }), "");
assertEqual("no typography fields / inline", getWidgetInlineStyle({ typography: {} }), undefined);

// 19. Helpers do not mutate input
const frozenTypoStyle: DesignStyle = { typography: { size: "xl", weight: "bold" } };
Object.freeze(frozenTypoStyle);
Object.freeze(frozenTypoStyle.typography);
assertEqual("no-mutation / typography classes", getWidgetStyleClassName(frozenTypoStyle), "text-xl font-bold");
assertEqual("no-mutation / typography inline", getWidgetInlineStyle(frozenTypoStyle), undefined);

// 20. Invalid/raw CSS font values do not appear in inline style
// (fontToken accepts only "heading"|"body"; anything else would be type-rejected and normalizer drops it)
// Simulate normalizer already stripping bad values — verify undefined fontToken returns nothing
assertEqual(
  "fontToken / undefined produces no fontFamily",
  getWidgetInlineStyle({ typography: { textAlign: "center" } }),
  undefined,
);

// 21. Numeric box padding → RTL-aware logical CSS properties (X8H).
assertEqual(
  "spacingBox / undefined returns nothing",
  getWidgetSpacingStyle(undefined),
  undefined,
);
assertEqual(
  "spacingBox / empty style returns nothing",
  getWidgetSpacingStyle({}),
  undefined,
);
assertEqual(
  "spacingBox / linked all sides → logical props",
  getWidgetSpacingStyle({
    spacingBox: {
      padding: { top: 16, right: 16, bottom: 16, left: 16, linked: true, unit: "px" },
    },
  }),
  {
    paddingBlockStart: "16px",
    paddingInlineEnd: "16px",
    paddingBlockEnd: "16px",
    paddingInlineStart: "16px",
  },
);
assertEqual(
  "spacingBox / per-side only emits defined sides",
  getWidgetSpacingStyle({
    spacingBox: { padding: { top: 8, left: 24, unit: "px" } },
  }),
  { paddingBlockStart: "8px", paddingInlineStart: "24px" },
);
assertEqual(
  "spacingBox / zero is an explicit value",
  getWidgetSpacingStyle({ spacingBox: { padding: { top: 0, unit: "px" } } }),
  { paddingBlockStart: "0px" },
);

// 22. Spacing output never emits margin and never raw strings.
{
  const spacing = getWidgetSpacingStyle({
    spacingBox: { padding: { top: 10, right: 20, bottom: 30, left: 40 } },
  });
  const json = JSON.stringify(spacing);
  assertTrue("spacingBox / no margin keys", !json.toLowerCase().includes("margin"));
  assertTrue(
    "spacingBox / uses logical block/inline props only",
    json.includes("paddingBlockStart") && json.includes("paddingInlineEnd"),
  );
}

// 23. Spacing helper does not mutate its input.
{
  const frozen: DesignStyle = {
    spacingBox: { padding: { top: 12, right: 12, bottom: 12, left: 12, unit: "px" } },
  };
  Object.freeze(frozen);
  Object.freeze(frozen.spacingBox);
  Object.freeze(frozen.spacingBox!.padding);
  assertEqual(
    "spacingBox / no mutation",
    getWidgetSpacingStyle(frozen),
    {
      paddingBlockStart: "12px",
      paddingInlineEnd: "12px",
      paddingBlockEnd: "12px",
      paddingInlineStart: "12px",
    },
  );
}

console.log("✓ Widget style assertions passed successfully.");
