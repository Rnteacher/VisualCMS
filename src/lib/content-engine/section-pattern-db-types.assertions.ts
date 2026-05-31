/**
 * Assertion tests for section-pattern-db-types.ts pure mapper.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/section-pattern-db-types.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  mapSectionPatternRow,
  type SectionPatternRow,
} from "./section-pattern-db-types";

// ---------------------------------------------------------------------------
// Minimal assert helpers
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

function assertDeepEqual(label: string, actual: unknown, expected: unknown): void {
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
// Shared fixture
// ---------------------------------------------------------------------------

const SECTION_JSON_FIXTURE = [
  {
    id: "section-1",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    layouts: { desktop: [{ widgetId: "w1", col: 1, row: 1, colSpan: 12, rowSpan: 3 }] },
    widgets: [{ id: "w1", type: "heading", props: { text: "Hello", level: "h1" } }],
  },
];

const baseRow: SectionPatternRow = {
  id: "pat-uuid-1",
  site_id: "site-uuid-1",
  name: "Hero Banner",
  description: "A full-width hero section",
  category: "hero",
  section_json: SECTION_JSON_FIXTURE,
  thumbnail_media_asset_id: "thumb-uuid-1",
  is_archived: false,
  sort_order: 0,
  created_at: "2026-05-29T00:00:00Z",
  updated_at: "2026-05-29T00:00:00Z",
};

// ---------------------------------------------------------------------------
// mapSectionPatternRow tests
// ---------------------------------------------------------------------------

console.log("\nmapSectionPatternRow");

{
  const result = mapSectionPatternRow(baseRow);
  assertDeepEqual("maps all fields", result, {
    id: "pat-uuid-1",
    siteId: "site-uuid-1",
    name: "Hero Banner",
    description: "A full-width hero section",
    category: "hero",
    sectionJson: SECTION_JSON_FIXTURE,
    thumbnailMediaAssetId: "thumb-uuid-1",
    isArchived: false,
    sortOrder: 0,
    createdAt: "2026-05-29T00:00:00Z",
    updatedAt: "2026-05-29T00:00:00Z",
  });
}

{
  // null description → absent (undefined) in output
  const result = mapSectionPatternRow({ ...baseRow, description: null });
  assert("null description becomes undefined", result.description === undefined);
  assert("null description: key not present as null", result.description !== null);
}

{
  // null thumbnail → absent (undefined) in output
  const result = mapSectionPatternRow({ ...baseRow, thumbnail_media_asset_id: null });
  assert("null thumbnail becomes undefined", result.thumbnailMediaAssetId === undefined);
  assert("null thumbnail: key not present as null", result.thumbnailMediaAssetId !== null);
}

{
  // section_json array is preserved as-is
  const result = mapSectionPatternRow(baseRow);
  assertDeepEqual("section_json array preserved", result.sectionJson, SECTION_JSON_FIXTURE);
}

{
  // Empty section_json array
  const result = mapSectionPatternRow({ ...baseRow, section_json: [] });
  assertDeepEqual("empty section_json array preserved", result.sectionJson, []);
}

{
  // is_archived true preserved
  const result = mapSectionPatternRow({ ...baseRow, is_archived: true });
  assert("is_archived true preserved", result.isArchived === true);
}

{
  // sort_order non-zero preserved
  const result = mapSectionPatternRow({ ...baseRow, sort_order: 5 });
  assert("sort_order 5 preserved", result.sortOrder === 5);
}

{
  // Category preserved
  const result = mapSectionPatternRow({ ...baseRow, category: "cta" });
  assert("category preserved", result.category === "cta");
}

{
  // Timestamps preserved
  const result = mapSectionPatternRow({
    ...baseRow,
    created_at: "2025-01-01T08:00:00Z",
    updated_at: "2026-03-15T12:30:00Z",
  });
  assert("createdAt preserved", result.createdAt === "2025-01-01T08:00:00Z");
  assert("updatedAt preserved", result.updatedAt === "2026-03-15T12:30:00Z");
}

{
  // Verify the input row is not mutated by the mapper
  const original = { ...baseRow };
  const before = JSON.stringify(original);
  const result = mapSectionPatternRow(original);
  // Mutate the result to confirm it's a separate object
  (result as { id: string }).id = "mutated";
  assert("row not mutated by mapper", JSON.stringify(original) === before);
}

{
  // Multiple sections in section_json
  const multiSection = [
    { ...SECTION_JSON_FIXTURE[0] },
    { ...SECTION_JSON_FIXTURE[0], id: "section-2" },
  ];
  const result = mapSectionPatternRow({ ...baseRow, section_json: multiSection });
  assert("multi-section array length preserved", result.sectionJson.length === 2);
  assert("first section id preserved", result.sectionJson[0].id === "section-1");
  assert("second section id preserved", result.sectionJson[1].id === "section-2");
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
