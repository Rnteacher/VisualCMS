/**
 * Assertion tests for reusable-component-db-types.ts pure mapper.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/reusable-component-db-types.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  mapReusableComponentRow,
  type ReusableComponentRow,
} from "./reusable-component-db-types";
import type { GridSection } from "@/lib/grid-cms/schema";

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

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const sampleSections: GridSection[] = [
  {
    id: "sec-1",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
    layouts: {
      desktop: [{ widgetId: "w-1", col: 1, row: 1, colSpan: 12, rowSpan: 2 }],
      tablet: [{ widgetId: "w-1", col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
      mobile: [{ widgetId: "w-1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    },
    widgets: [{ id: "w-1", type: "heading", props: { text: "Hi", level: "h2" } }],
  },
];

const baseRow: ReusableComponentRow = {
  id: "rc-uuid-1",
  site_id: "site-uuid-1",
  name: "CTA Block",
  description: "A reusable call to action",
  category: "cta",
  layout_json: sampleSections,
  status: "draft",
  version: 1,
  is_archived: false,
  created_at: "2026-05-31T00:00:00Z",
  updated_at: "2026-05-31T00:00:00Z",
};

// ---------------------------------------------------------------------------
// mapReusableComponentRow tests
// ---------------------------------------------------------------------------

console.log("\nmapReusableComponentRow");

{
  const r = mapReusableComponentRow(baseRow);
  assert("id mapped", r.id === "rc-uuid-1");
  assert("site_id → siteId", r.siteId === "site-uuid-1");
  assert("name mapped", r.name === "CTA Block");
  assert("description mapped", r.description === "A reusable call to action");
  assert("category mapped", r.category === "cta");
  assert("layout_json → layoutJson array", Array.isArray(r.layoutJson) && r.layoutJson.length === 1);
  assert("layoutJson section id preserved", r.layoutJson[0].id === "sec-1");
  assert("status draft preserved", r.status === "draft");
  assert("version mapped", r.version === 1);
  assert("is_archived → isArchived", r.isArchived === false);
  assert("createdAt mapped", r.createdAt === "2026-05-31T00:00:00Z");
  assert("updatedAt mapped", r.updatedAt === "2026-05-31T00:00:00Z");
}

{
  // description null → undefined (absent)
  const r = mapReusableComponentRow({ ...baseRow, description: null });
  assert("description null → undefined", r.description === undefined);
}

{
  const r = mapReusableComponentRow({ ...baseRow, status: "published" });
  assert("status published preserved", r.status === "published");
}

{
  const r = mapReusableComponentRow({ ...baseRow, status: "archived" });
  assert("status archived preserved", r.status === "archived");
}

{
  // Unknown status falls back to draft defensively.
  const r = mapReusableComponentRow({ ...baseRow, status: "weird_future_status" });
  assert("unknown status → draft fallback", r.status === "draft");
}

{
  const r = mapReusableComponentRow({ ...baseRow, version: 7 });
  assert("version 7 preserved", r.version === 7);
}

{
  const r = mapReusableComponentRow({ ...baseRow, is_archived: true });
  assert("is_archived true preserved", r.isArchived === true);
}

{
  // Mapper does not mutate the input row.
  const original = { ...baseRow };
  const before = JSON.stringify(original);
  const r = mapReusableComponentRow(original);
  (r as { id: string }).id = "mutated";
  assert("row not mutated by mapper", JSON.stringify(original) === before);
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
