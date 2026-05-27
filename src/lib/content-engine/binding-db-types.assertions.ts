/**
 * Content Engine binding DB row mapper assertion tests.
 *
 * No test framework. Run with:
 *
 *   npx tsx src/lib/content-engine/binding-db-types.assertions.ts
 *
 * No DB required. No packages.
 */

import {
  mapBindingFallbackPolicy,
  mapContentTemplateBindingRow,
  type ContentTemplateBindingRow,
} from "./binding-db-types";

let passCount = 0;
let failCount = 0;

function assertEquals<T>(actual: T, expected: T, message: string): void {
  if (actual === expected) {
    passCount++;
  } else {
    failCount++;
    console.error(
      `FAIL: ${message}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`,
    );
  }
}

const baseRow: ContentTemplateBindingRow = {
  id: "binding-uuid-1",
  site_id: "site-uuid-1",
  page_id: "page-uuid-1",
  template_id: null,
  widget_id: "widget-abc",
  prop_path: "heading",
  content_type_id: "content-type-uuid-1",
  field_id: "field-uuid-1",
  fallback_policy: "literal",
  created_at: "2026-05-27T00:00:00Z",
  updated_at: "2026-05-27T00:00:00Z",
};

{
  const binding = mapContentTemplateBindingRow(baseRow);

  assertEquals(binding.id, "binding-uuid-1", "map binding: id");
  assertEquals(binding.siteId, "site-uuid-1", "map binding: siteId");
  assertEquals(binding.pageId, "page-uuid-1", "map binding: pageId");
  assertEquals(binding.templateId, undefined, "map binding: null templateId omitted");
  assertEquals(binding.widgetId, "widget-abc", "map binding: widgetId");
  assertEquals(binding.propPath, "heading", "map binding: propPath");
  assertEquals(binding.contentTypeId, "content-type-uuid-1", "map binding: contentTypeId");
  assertEquals(binding.fieldId, "field-uuid-1", "map binding: fieldId");
  assertEquals(binding.fallbackPolicy, "literal", "map binding: literal fallback");
}

{
  const row: ContentTemplateBindingRow = {
    ...baseRow,
    page_id: null,
    template_id: "template-uuid-1",
    fallback_policy: "hide",
  };
  const binding = mapContentTemplateBindingRow(row);

  assertEquals(binding.pageId, undefined, "map binding: null pageId omitted");
  assertEquals(binding.templateId, "template-uuid-1", "map binding: templateId");
  assertEquals(binding.fallbackPolicy, "hide", "map binding: hide fallback");
}

{
  const original = { ...baseRow };
  const before = JSON.stringify(original);
  const binding = mapContentTemplateBindingRow(original);
  binding.widgetId = "changed-in-output";

  assertEquals(
    JSON.stringify(original),
    before,
    "map binding: row is not mutated",
  );
}

assertEquals(mapBindingFallbackPolicy("literal"), "literal", "fallback policy: literal");
assertEquals(mapBindingFallbackPolicy("hide"), "hide", "fallback policy: hide");
assertEquals(mapBindingFallbackPolicy("unknown"), "literal", "fallback policy: unknown -> literal");
assertEquals(mapBindingFallbackPolicy(""), "literal", "fallback policy: empty -> literal");

const total = passCount + failCount;
if (failCount > 0) {
  console.error(`\n${failCount} of ${total} assertions FAILED.`);
  process.exit(1);
} else {
  console.log(`All ${total} binding-db-types assertions passed.`);
}
