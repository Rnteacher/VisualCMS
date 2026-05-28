/**
 * Assertion tests for the pure `applyHeroHeadingBindingsToLayout` helper.
 *
 * Run with:
 *   npx tsx src/lib/cms/content-binding-resolver.assertions.ts
 *
 * Exit code 0 = all passed.  Exit code 1 = at least one failure.
 * No external test framework.  No Supabase.  No DB.
 */

import { applyHeroHeadingBindingsToLayout } from "./content-binding-resolver-pure";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type {
  ContentFieldBinding,
  ContentFieldValueMap,
} from "@/lib/content-engine/types";

// ---------------------------------------------------------------------------
// Minimal assert helper
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ✓  ${label}`);
    passed++;
  } else {
    console.error(`  ✗  ${label}`);
    failed++;
  }
}

function assertDeepEqual(
  label: string,
  actual: unknown,
  expected: unknown,
): void {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr === expectedStr) {
    console.log(`  ✓  ${label}`);
    passed++;
  } else {
    console.error(`  ✗  ${label}`);
    console.error(`       actual:   ${actualStr}`);
    console.error(`       expected: ${expectedStr}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeLayout(heading: string): GridPageLayout {
  return {
    version: 1,
    sections: [
      {
        id: "sec-1",
        type: "gridSection",
        settings: {},
        layouts: { lg: [], md: [], sm: [] },
        widgets: [
          {
            id: "widget-hero-1",
            type: "hero",
            props: {
              heading,
              subheading: "Sub",
              ctaLabel: "Go",
              ctaHref: "/",
              backgroundImageUrl: null,
              overlayOpacity: 0.4,
            },
          },
          {
            id: "widget-rich-1",
            type: "richText",
            props: { html: "<p>body</p>" },
          },
        ],
      },
    ],
  } as unknown as GridPageLayout;
}

function makeBinding(
  overrides: Partial<ContentFieldBinding> = {},
): ContentFieldBinding {
  return {
    id: "binding-1",
    widgetId: "widget-hero-1",
    propPath: "heading",
    contentTypeId: "ct-uuid-1",
    contentTypeKey: "project",
    fieldId: "fld-uuid-1",
    fieldKey: "title",
    fallbackPolicy: "literal",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

console.log("\napplyHeroHeadingBindingsToLayout");

// 1. No bindings — layout returned as-is (same object reference).
{
  const layout = makeLayout("Literal Heading");
  const result = applyHeroHeadingBindingsToLayout(layout, [], {});
  assert("no bindings — returns same object", result === layout);
}

// 2. Binding present, field value present — heading patched.
{
  const layout = makeLayout("Original");
  const binding = makeBinding();
  const fieldValues: ContentFieldValueMap = { title: "Resolved Heading" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "heading replaced with resolved value",
    (hero.props as { heading: string }).heading === "Resolved Heading",
  );
}

// 3. Binding present but field value missing — literal heading preserved.
{
  const layout = makeLayout("Literal Kept");
  const binding = makeBinding();
  const fieldValues: ContentFieldValueMap = {};
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "missing field value keeps literal heading",
    (hero.props as { heading: string }).heading === "Literal Kept",
  );
}

// 4. Binding present but resolved value is empty string — literal preserved.
{
  const layout = makeLayout("Literal Kept");
  const binding = makeBinding();
  const fieldValues: ContentFieldValueMap = { title: "" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "empty string value keeps literal heading",
    (hero.props as { heading: string }).heading === "Literal Kept",
  );
}

// 5. Binding present but resolved value is non-string — literal preserved.
{
  const layout = makeLayout("Literal Kept");
  const binding = makeBinding();
  const fieldValues: ContentFieldValueMap = { title: 42 };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "non-string value keeps literal heading",
    (hero.props as { heading: string }).heading === "Literal Kept",
  );
}

// 6. Binding for a different widgetId — hero remains unchanged.
{
  const layout = makeLayout("Untouched");
  const binding = makeBinding({ widgetId: "widget-other-99" });
  const fieldValues: ContentFieldValueMap = { title: "Should Not Apply" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "binding for wrong widgetId does not patch hero",
    (hero.props as { heading: string }).heading === "Untouched",
  );
}

// 7. Non-hero widget with matching widgetId — not patched.
{
  const layout = makeLayout("Hero Literal");
  const binding = makeBinding({ widgetId: "widget-rich-1" });
  const fieldValues: ContentFieldValueMap = { title: "Should Not Apply" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const richText = result.sections[0].widgets[1];
  // richText has no heading prop — just confirm no crash and html is unchanged.
  assert(
    "non-hero widget not mutated",
    (richText.props as { html: string }).html === "<p>body</p>",
  );
}

// 8. Binding with propPath !== "heading" — not applied.
{
  const layout = makeLayout("Original");
  const binding = makeBinding({ propPath: "subheading", fieldKey: "title" });
  const fieldValues: ContentFieldValueMap = { title: "Should Not Affect Heading" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "non-heading propPath does not patch heading",
    (hero.props as { heading: string }).heading === "Original",
  );
}

// 9. Input layout is not mutated.
{
  const layout = makeLayout("Immutable");
  const frozen = JSON.stringify(layout);
  const binding = makeBinding();
  const fieldValues: ContentFieldValueMap = { title: "Patched" };
  applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);
  assert(
    "original layout is not mutated",
    JSON.stringify(layout) === frozen,
  );
}

// 10. Multiple sections — only the widget with the matching binding is patched.
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec-1",
        type: "gridSection",
        settings: {},
        layouts: { lg: [], md: [], sm: [] },
        widgets: [
          {
            id: "widget-hero-1",
            type: "hero",
            props: {
              heading: "First",
              subheading: "",
              ctaLabel: "",
              ctaHref: "/",
              backgroundImageUrl: null,
              overlayOpacity: 0,
            },
          },
        ],
      },
      {
        id: "sec-2",
        type: "gridSection",
        settings: {},
        layouts: { lg: [], md: [], sm: [] },
        widgets: [
          {
            id: "widget-hero-2",
            type: "hero",
            props: {
              heading: "Second",
              subheading: "",
              ctaLabel: "",
              ctaHref: "/",
              backgroundImageUrl: null,
              overlayOpacity: 0,
            },
          },
        ],
      },
    ],
  } as unknown as GridPageLayout;

  const binding = makeBinding({ widgetId: "widget-hero-2", fieldKey: "title" });
  const fieldValues: ContentFieldValueMap = { title: "Patched Second" };
  const result = applyHeroHeadingBindingsToLayout(layout, [binding], fieldValues);

  const first = result.sections[0].widgets[0];
  const second = result.sections[1].widgets[0];
  assert(
    "unbound hero in first section unchanged",
    (first.props as { heading: string }).heading === "First",
  );
  assert(
    "bound hero in second section patched",
    (second.props as { heading: string }).heading === "Patched Second",
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
