/**
 * Content Engine — DB row mapper assertion tests.
 *
 * No test framework.  Run with:
 *
 *   npx tsx src/lib/content-engine/db-types.assertions.ts
 *
 * Covers:
 *   - mapContentTypeRow — correct field mapping, optional description handling
 *   - mapContentFieldRow — correct field mapping, options omission for empty {}
 *   - field type alignment with helpers.ts (all known types accepted by
 *     isKnownContentFieldType, matching the migration CHECK constraint)
 *
 * No DB required.  No packages.
 */

import { isKnownContentFieldType } from "./helpers";
import { mapContentFieldRow, mapContentTypeRow } from "./db-types";
import type { ContentFieldRow, ContentTypeRow } from "./db-types";

// ---------------------------------------------------------------------------
// Minimal assertion helpers
// ---------------------------------------------------------------------------

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    passCount++;
  } else {
    failCount++;
    console.error(`FAIL: ${message}`);
  }
}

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

// ---------------------------------------------------------------------------
// mapContentTypeRow
// ---------------------------------------------------------------------------

const baseTypeRow: ContentTypeRow = {
  id: "ct-uuid-1",
  site_id: "site-uuid-1",
  key: "project",
  label: "Projects",
  description: null,
  created_at: "2026-05-25T00:00:00Z",
  updated_at: "2026-05-25T00:00:00Z",
};

// Basic mapping
{
  const def = mapContentTypeRow(baseTypeRow);
  assertEquals(def.id, "ct-uuid-1", "mapContentTypeRow: id");
  assertEquals(def.siteId, "site-uuid-1", "mapContentTypeRow: siteId");
  assertEquals(def.key, "project", "mapContentTypeRow: key");
  assertEquals(def.label, "Projects", "mapContentTypeRow: label");
  assertEquals(def.description, undefined, "mapContentTypeRow: null description → undefined");
}

// With description
{
  const rowWithDesc: ContentTypeRow = {
    ...baseTypeRow,
    description: "All project entries",
  };
  const def = mapContentTypeRow(rowWithDesc);
  assertEquals(
    def.description,
    "All project entries",
    "mapContentTypeRow: non-null description preserved",
  );
}

// Non-ASCII label: the mapper must preserve whatever string is in the column.
// (Hebrew labels are allowed in DB; we test with a multi-word string to prove
// the mapper does not trim or transform the label value.)
{
  const rowMultiWord: ContentTypeRow = {
    ...baseTypeRow,
    label: "Project Entries",
  };
  const def = mapContentTypeRow(rowMultiWord);
  assertEquals(def.label, "Project Entries", "mapContentTypeRow: multi-word label preserved as-is");
}

// id and siteId are always present (not optional) on a mapped row
{
  const def = mapContentTypeRow(baseTypeRow);
  assert(typeof def.id === "string", "mapContentTypeRow: id is string");
  assert(typeof def.siteId === "string", "mapContentTypeRow: siteId is string");
}

// ---------------------------------------------------------------------------
// mapContentFieldRow
// ---------------------------------------------------------------------------

const baseFieldRow: ContentFieldRow = {
  id: "cf-uuid-1",
  site_id: "site-uuid-1",
  content_type_id: "ct-uuid-1",
  key: "title",
  label: "Title",
  field_type: "text",
  required: false,
  options: {},
  sort_order: 0,
  created_at: "2026-05-25T00:00:00Z",
  updated_at: "2026-05-25T00:00:00Z",
};

// Basic mapping
{
  const def = mapContentFieldRow(baseFieldRow);
  assertEquals(def.id, "cf-uuid-1", "mapContentFieldRow: id");
  assertEquals(def.siteId, "site-uuid-1", "mapContentFieldRow: siteId");
  assertEquals(def.contentTypeId, "ct-uuid-1", "mapContentFieldRow: contentTypeId");
  assertEquals(def.key, "title", "mapContentFieldRow: key");
  assertEquals(def.label, "Title", "mapContentFieldRow: label");
  assertEquals(def.fieldType, "text", "mapContentFieldRow: fieldType");
  assertEquals(def.required, false, "mapContentFieldRow: required false");
  assertEquals(def.sortOrder, 0, "mapContentFieldRow: sortOrder");
}

// Empty options → undefined
{
  const def = mapContentFieldRow(baseFieldRow);
  assertEquals(
    def.options,
    undefined,
    "mapContentFieldRow: empty options {} → undefined",
  );
}

// Non-empty options → preserved
{
  const rowWithOptions: ContentFieldRow = {
    ...baseFieldRow,
    field_type: "select",
    options: {
      fieldType: "select",
      choices: [{ value: "a", label: "Option A" }],
    },
  };
  const def = mapContentFieldRow(rowWithOptions);
  assert(def.options !== undefined, "mapContentFieldRow: non-empty options → defined");
  assert(
    typeof def.options === "object",
    "mapContentFieldRow: options is an object",
  );
}

// required = true
{
  const rowRequired: ContentFieldRow = {
    ...baseFieldRow,
    required: true,
  };
  const def = mapContentFieldRow(rowRequired);
  assertEquals(def.required, true, "mapContentFieldRow: required true");
}

// sort_order carried through
{
  const rowOrdered: ContentFieldRow = {
    ...baseFieldRow,
    sort_order: 5,
  };
  const def = mapContentFieldRow(rowOrdered);
  assertEquals(def.sortOrder, 5, "mapContentFieldRow: sortOrder 5");
}

// All MVP field types map correctly
const mvpTypes = [
  "text",
  "textarea",
  "richText",
  "number",
  "boolean",
  "date",
  "url",
  "media",
] as const;

for (const ft of mvpTypes) {
  const row: ContentFieldRow = { ...baseFieldRow, field_type: ft };
  const def = mapContentFieldRow(row);
  assertEquals(def.fieldType, ft, `mapContentFieldRow: MVP type ${ft}`);
}

// Later field types also map through
const laterTypes = [
  "email",
  "select",
  "multiSelect",
  "relation",
  "repeater",
  "gallery",
] as const;

for (const ft of laterTypes) {
  const row: ContentFieldRow = { ...baseFieldRow, field_type: ft };
  const def = mapContentFieldRow(row);
  assertEquals(def.fieldType, ft, `mapContentFieldRow: later type ${ft}`);
}

// ---------------------------------------------------------------------------
// Field type alignment: migration CHECK vs isKnownContentFieldType
//
// Every value in the migration's CHECK constraint should also be accepted by
// isKnownContentFieldType (and vice versa).  This assertion set validates that
// the two lists are in sync.
// ---------------------------------------------------------------------------

// All types from the migration CHECK constraint.
const migrationAllowedTypes = [
  // MVP
  "text",
  "textarea",
  "richText",
  "number",
  "boolean",
  "date",
  "url",
  "media",
  // Later
  "email",
  "select",
  "multiSelect",
  "relation",
  "repeater",
  "gallery",
];

for (const ft of migrationAllowedTypes) {
  assert(
    isKnownContentFieldType(ft),
    `field type alignment: "${ft}" in migration → isKnownContentFieldType`,
  );
}

// Values NOT in the migration constraint must not be accepted either.
const invalidTypes = ["free_form", "object", "json", "TEXT", "MEDIA", "", "any"];

for (const ft of invalidTypes) {
  assert(
    !isKnownContentFieldType(ft),
    `field type alignment: "${ft}" is NOT a known type`,
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

const total = passCount + failCount;
if (failCount > 0) {
  console.error(`\n${failCount} of ${total} assertions FAILED.`);
  process.exit(1);
} else {
  console.log(`All ${total} db-types assertions passed.`);
}
