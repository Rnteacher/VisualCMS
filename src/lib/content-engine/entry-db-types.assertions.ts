/**
 * Assertion tests for entry-db-types.ts pure mappers.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/entry-db-types.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  mapContentEntryRow,
  mapContentFieldValueRow,
  type ContentEntryRow,
  type ContentFieldValueRow,
} from "./entry-db-types";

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
// mapContentEntryRow tests
// ---------------------------------------------------------------------------

console.log("\nmapContentEntryRow");

const baseEntryRow: ContentEntryRow = {
  id: "ent-uuid-1",
  site_id: "site-uuid-1",
  content_type_id: "ct-uuid-1",
  content_type_key: "project",
  slug: "demo-project",
  title: "Demo Project",
  status: "published",
  created_at: "2026-05-27T00:00:00Z",
  updated_at: "2026-05-27T00:00:00Z",
};

{
  const result = mapContentEntryRow(baseEntryRow);
  assertDeepEqual("maps all fields", result, {
    id: "ent-uuid-1",
    siteId: "site-uuid-1",
    contentTypeId: "ct-uuid-1",
    contentTypeKey: "project",
    slug: "demo-project",
    title: "Demo Project",
    status: "published",
    createdAt: "2026-05-27T00:00:00Z",
    updatedAt: "2026-05-27T00:00:00Z",
  });
}

{
  const rowWithNullSlug: ContentEntryRow = { ...baseEntryRow, slug: null };
  const result = mapContentEntryRow(rowWithNullSlug);
  assert("null slug becomes undefined", result.slug === undefined);
}

{
  const draftRow: ContentEntryRow = { ...baseEntryRow, status: "draft" };
  const result = mapContentEntryRow(draftRow);
  assert("draft status preserved", result.status === "draft");
}

{
  const archivedRow: ContentEntryRow = { ...baseEntryRow, status: "archived" };
  const result = mapContentEntryRow(archivedRow);
  assert("archived status preserved", result.status === "archived");
}

// ---------------------------------------------------------------------------
// mapContentFieldValueRow tests
// ---------------------------------------------------------------------------

console.log("\nmapContentFieldValueRow");

const baseValueRow: ContentFieldValueRow = {
  id: "val-uuid-1",
  site_id: "site-uuid-1",
  entry_id: "ent-uuid-1",
  field_id: "fld-uuid-1",
  field_key: "heading",
  value: "Hello World",
  created_at: "2026-05-27T00:00:00Z",
  updated_at: "2026-05-27T00:00:00Z",
};

{
  const result = mapContentFieldValueRow(baseValueRow);
  assertDeepEqual("maps all fields (string value)", result, {
    id: "val-uuid-1",
    siteId: "site-uuid-1",
    entryId: "ent-uuid-1",
    fieldId: "fld-uuid-1",
    fieldKey: "heading",
    value: "Hello World",
  });
}

{
  const numRow: ContentFieldValueRow = { ...baseValueRow, value: 42 };
  const result = mapContentFieldValueRow(numRow);
  assert("numeric value passed through", result.value === 42);
}

{
  const boolRow: ContentFieldValueRow = { ...baseValueRow, value: false };
  const result = mapContentFieldValueRow(boolRow);
  assert("boolean value passed through", result.value === false);
}

{
  const nullRow: ContentFieldValueRow = { ...baseValueRow, value: null };
  const result = mapContentFieldValueRow(nullRow);
  assert("null value passed through", result.value === null);
}

{
  const objRow: ContentFieldValueRow = {
    ...baseValueRow,
    value: { kind: "media", mediaAssetId: "asset-uuid-1" },
  };
  const result = mapContentFieldValueRow(objRow);
  assertDeepEqual("media ref object value passed through", result.value, {
    kind: "media",
    mediaAssetId: "asset-uuid-1",
  });
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
