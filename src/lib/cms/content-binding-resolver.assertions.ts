/**
 * Assertion tests for the pure `applyHeroHeadingBindingsToLayout` helper.
 *
 * Run with:
 *   npx tsx src/lib/cms/content-binding-resolver.assertions.ts
 *
 * Exit code 0 = all passed.  Exit code 1 = at least one failure.
 * No external test framework.  No Supabase.  No DB.
 */

import {
  applyHeroHeadingBindingsToLayout,
  applyHeroSubheadingBindingsToLayout,
  applyHeroBindingsToLayout,
  applyDynamicFieldBindingsToLayout,
} from "./content-binding-resolver-pure";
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

function makeLayout(heading: string, subheading = "Sub"): GridPageLayout {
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
              subheading,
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

function makeSubheadingBinding(
  overrides: Partial<ContentFieldBinding> = {},
): ContentFieldBinding {
  return {
    id: "binding-sub-1",
    widgetId: "widget-hero-1",
    propPath: "subheading",
    contentTypeId: "ct-uuid-1",
    contentTypeKey: "project",
    fieldId: "fld-uuid-2",
    fieldKey: "description",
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
// applyHeroSubheadingBindingsToLayout (Phase 6N)
// ---------------------------------------------------------------------------

console.log("\napplyHeroSubheadingBindingsToLayout");

// S1. No subheading bindings — layout returned as-is (same object reference).
{
  const layout = makeLayout("Heading", "Literal Sub");
  const result = applyHeroSubheadingBindingsToLayout(layout, [], {});
  assert("S1: no bindings — returns same object", result === layout);
}

// S2. Subheading binding present, field value present — subheading patched.
{
  const layout = makeLayout("Heading", "Original Sub");
  const binding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { description: "Resolved Sub" };
  const result = applyHeroSubheadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "S2: subheading replaced with resolved value",
    (hero.props as { subheading: string }).subheading === "Resolved Sub",
  );
}

// S3. Subheading binding present but field value missing — literal preserved.
{
  const layout = makeLayout("Heading", "Literal Sub Kept");
  const binding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = {};
  const result = applyHeroSubheadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "S3: missing field value keeps literal subheading",
    (hero.props as { subheading: string }).subheading === "Literal Sub Kept",
  );
}

// S4. Subheading binding present, empty string value — literal preserved.
{
  const layout = makeLayout("Heading", "Literal Sub Kept");
  const binding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { description: "" };
  const result = applyHeroSubheadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "S4: empty string value keeps literal subheading",
    (hero.props as { subheading: string }).subheading === "Literal Sub Kept",
  );
}

// S5. Subheading binding does not affect heading prop.
{
  const layout = makeLayout("Original Heading", "Original Sub");
  const binding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { description: "Resolved Sub" };
  const result = applyHeroSubheadingBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "S5: subheading binding does not touch heading",
    (hero.props as { heading: string }).heading === "Original Heading",
  );
}

// S6. Input layout is not mutated by subheading patcher.
{
  const layout = makeLayout("Heading", "Immutable Sub");
  const frozen = JSON.stringify(layout);
  const binding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { description: "Patched Sub" };
  applyHeroSubheadingBindingsToLayout(layout, [binding], fieldValues);
  assert(
    "S6: original layout not mutated by subheading patcher",
    JSON.stringify(layout) === frozen,
  );
}

// ---------------------------------------------------------------------------
// applyHeroBindingsToLayout — combined heading + subheading (Phase 6N)
// ---------------------------------------------------------------------------

console.log("\napplyHeroBindingsToLayout (combined)");

// C1. Resolves heading only (no subheading binding).
{
  const layout = makeLayout("Original Heading", "Original Sub");
  const headingBinding = makeBinding();
  const fieldValues: ContentFieldValueMap = { title: "Resolved Heading" };
  const result = applyHeroBindingsToLayout(layout, [headingBinding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "C1: heading resolved, subheading unchanged",
    (hero.props as { heading: string }).heading === "Resolved Heading" &&
      (hero.props as { subheading: string }).subheading === "Original Sub",
  );
}

// C2. Resolves subheading only (no heading binding).
{
  const layout = makeLayout("Original Heading", "Original Sub");
  const subBinding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { description: "Resolved Sub" };
  const result = applyHeroBindingsToLayout(layout, [subBinding], fieldValues);
  const hero = result.sections[0].widgets[0];
  assert(
    "C2: subheading resolved, heading unchanged",
    (hero.props as { heading: string }).heading === "Original Heading" &&
      (hero.props as { subheading: string }).subheading === "Resolved Sub",
  );
}

// C3. Resolves both heading and subheading from same entry field value map.
{
  const layout = makeLayout("Original Heading", "Original Sub");
  const headingBinding = makeBinding();
  const subBinding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = {
    title: "Resolved Heading",
    description: "Resolved Sub",
  };
  const result = applyHeroBindingsToLayout(
    layout,
    [headingBinding, subBinding],
    fieldValues,
  );
  const hero = result.sections[0].widgets[0];
  assert(
    "C3: both heading and subheading resolved from same field value map",
    (hero.props as { heading: string }).heading === "Resolved Heading" &&
      (hero.props as { subheading: string }).subheading === "Resolved Sub",
  );
}

// C4. Heading resolved, subheading field value missing — subheading uses literal.
{
  const layout = makeLayout("Original Heading", "Literal Sub Kept");
  const headingBinding = makeBinding();
  const subBinding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = { title: "Resolved Heading" };
  const result = applyHeroBindingsToLayout(
    layout,
    [headingBinding, subBinding],
    fieldValues,
  );
  const hero = result.sections[0].widgets[0];
  assert(
    "C4: heading resolved, subheading falls back to literal when field missing",
    (hero.props as { heading: string }).heading === "Resolved Heading" &&
      (hero.props as { subheading: string }).subheading === "Literal Sub Kept",
  );
}

// C5. No bindings — combined function returns same object reference.
{
  const layout = makeLayout("Heading", "Sub");
  const result = applyHeroBindingsToLayout(layout, [], {});
  assert("C5: no bindings — returns same object", result === layout);
}

// C6. Combined function does not mutate input layout.
{
  const layout = makeLayout("Heading", "Sub");
  const frozen = JSON.stringify(layout);
  const headingBinding = makeBinding();
  const subBinding = makeSubheadingBinding();
  const fieldValues: ContentFieldValueMap = {
    title: "Patched H",
    description: "Patched S",
  };
  applyHeroBindingsToLayout(layout, [headingBinding, subBinding], fieldValues);
  assert(
    "C6: original layout not mutated by combined patcher",
    JSON.stringify(layout) === frozen,
  );
}

// C7. Non-hero widget unaffected by combined patcher.
{
  const layout = makeLayout("Hero Literal", "Sub Literal");
  const binding = makeBinding({ widgetId: "widget-rich-1" });
  const subBinding = makeSubheadingBinding({ widgetId: "widget-rich-1" });
  const fieldValues: ContentFieldValueMap = {
    title: "Should Not Apply",
    description: "Should Not Apply",
  };
  const result = applyHeroBindingsToLayout(
    layout,
    [binding, subBinding],
    fieldValues,
  );
  const richText = result.sections[0].widgets[1];
  assert(
    "C7: non-hero widget not mutated by combined patcher",
    (richText.props as { html: string }).html === "<p>body</p>",
  );
}

// ---------------------------------------------------------------------------
// applyDynamicFieldBindingsToLayout (Phase 6Y)
// ---------------------------------------------------------------------------

console.log("\napplyDynamicFieldBindingsToLayout");

function makeDynamicFieldLayout(fallbackText = "Fallback"): GridPageLayout {
  return {
    version: 1,
    sections: [
      {
        id: "sec-df-1",
        type: "gridSection",
        settings: {},
        layouts: { lg: [], md: [], sm: [] },
        widgets: [
          {
            id: "widget-df-1",
            type: "dynamicField",
            props: { fallbackText, display: "plain" },
          },
          {
            id: "widget-hero-side",
            type: "hero",
            props: {
              heading: "Hero Heading",
              subheading: "Sub",
              ctaLabel: "Go",
              ctaHref: "/",
              backgroundImageUrl: null,
              overlayOpacity: 0.4,
            },
          },
        ],
      },
    ],
  } as unknown as GridPageLayout;
}

function makeDfBinding(
  overrides: Partial<ContentFieldBinding> = {},
): ContentFieldBinding {
  return {
    id: "binding-df-1",
    widgetId: "widget-df-1",
    propPath: "value",
    contentTypeId: "ct-uuid-df",
    contentTypeKey: "article",
    fieldId: "fld-uuid-df",
    fieldKey: "body",
    fallbackPolicy: "literal",
    ...overrides,
  };
}

// D1. No bindings — layout returned as-is (same object reference).
{
  const layout = makeDynamicFieldLayout();
  const result = applyDynamicFieldBindingsToLayout(layout, [], {});
  assert("D1: no bindings — returns same object", result === layout);
}

// D2. Binding present, field value present — value patched.
{
  const layout = makeDynamicFieldLayout();
  const binding = makeDfBinding();
  const fieldValues: ContentFieldValueMap = { body: "Resolved Value" };
  const result = applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  const widget = result.sections[0].widgets[0];
  assert(
    "D2: value replaced with resolved field value",
    (widget.props as { value: string }).value === "Resolved Value",
  );
}

// D3. Binding present but field value missing — widget not mutated.
{
  const layout = makeDynamicFieldLayout("Fallback Text");
  const binding = makeDfBinding();
  const fieldValues: ContentFieldValueMap = {};
  const result = applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  const widget = result.sections[0].widgets[0];
  assert(
    "D3: missing field value — widget not mutated",
    (widget.props as { value?: string }).value === undefined &&
      (widget.props as { fallbackText: string }).fallbackText === "Fallback Text",
  );
}

// D4. Binding present, empty string value — widget not mutated.
{
  const layout = makeDynamicFieldLayout("Fallback Text");
  const binding = makeDfBinding();
  const fieldValues: ContentFieldValueMap = { body: "" };
  const result = applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  const widget = result.sections[0].widgets[0];
  assert(
    "D4: empty string value — widget not mutated",
    (widget.props as { value?: string }).value === undefined,
  );
}

// D5. Binding for hero widget with propPath="value" — hero not patched.
{
  const layout = makeDynamicFieldLayout();
  const binding = makeDfBinding({ widgetId: "widget-hero-side", propPath: "value" });
  const fieldValues: ContentFieldValueMap = { body: "Should Not Apply" };
  const result = applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  const hero = result.sections[0].widgets[1];
  // Hero widget should not have a "value" prop patched in.
  assert(
    "D5: binding matched to hero widget (wrong type) — hero not patched",
    (hero.props as { value?: string }).value === undefined,
  );
}

// D6. Input layout is not mutated.
{
  const layout = makeDynamicFieldLayout();
  const frozen = JSON.stringify(layout);
  const binding = makeDfBinding();
  const fieldValues: ContentFieldValueMap = { body: "Patched" };
  applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  assert("D6: original layout not mutated", JSON.stringify(layout) === frozen);
}

// D7. Binding for wrong widgetId — dynamicField widget not patched.
{
  const layout = makeDynamicFieldLayout();
  const binding = makeDfBinding({ widgetId: "widget-other-99" });
  const fieldValues: ContentFieldValueMap = { body: "Should Not Apply" };
  const result = applyDynamicFieldBindingsToLayout(layout, [binding], fieldValues);
  const widget = result.sections[0].widgets[0];
  assert(
    "D7: binding for wrong widgetId — dynamicField not patched",
    (widget.props as { value?: string }).value === undefined,
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
