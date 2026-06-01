/**
 * Assertion tests for site-layout-assignment-db-types.ts pure mapper.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/site-layout-assignment-db-types.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  mapSiteLayoutAssignmentRow,
  type SiteLayoutAssignmentRow,
} from "./site-layout-assignment-db-types";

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
// Fixture: scope = 'all'
// ---------------------------------------------------------------------------

const allScopeRow: SiteLayoutAssignmentRow = {
  id: "sla-uuid-1",
  site_id: "site-uuid-1",
  slot: "footer",
  component_id: "rc-uuid-1",
  scope: "all",
  page_id: null,
  route_base: null,
  content_type_id: null,
  priority: 100,
  is_active: true,
  created_at: "2026-05-31T00:00:00Z",
  updated_at: "2026-05-31T00:00:00Z",
};

console.log("\nmapSiteLayoutAssignmentRow — scope all");

{
  const r = mapSiteLayoutAssignmentRow(allScopeRow);
  assert("id mapped", r.id === "sla-uuid-1");
  assert("site_id → siteId", r.siteId === "site-uuid-1");
  assert("slot footer preserved", r.slot === "footer");
  assert("component_id → componentId", r.componentId === "rc-uuid-1");
  assert("scope all preserved", r.scope === "all");
  assert("page_id null → undefined", r.pageId === undefined);
  assert("route_base null → undefined", r.routeBase === undefined);
  assert("content_type_id null → undefined", r.contentTypeId === undefined);
  assert("priority mapped", r.priority === 100);
  assert("is_active → isActive", r.isActive === true);
  assert("createdAt mapped", r.createdAt === "2026-05-31T00:00:00Z");
  assert("updatedAt mapped", r.updatedAt === "2026-05-31T00:00:00Z");
}

// ---------------------------------------------------------------------------
// Fixture: scope = 'page'
// ---------------------------------------------------------------------------

console.log("\nmapSiteLayoutAssignmentRow — scope page");

{
  const r = mapSiteLayoutAssignmentRow({
    ...allScopeRow,
    slot: "header",
    scope: "page",
    page_id: "page-uuid-9",
    priority: 200,
  });
  assert("slot header preserved", r.slot === "header");
  assert("scope page preserved", r.scope === "page");
  assert("pageId mapped", r.pageId === "page-uuid-9");
  assert("routeBase still undefined", r.routeBase === undefined);
  assert("priority 200 preserved", r.priority === 200);
}

// ---------------------------------------------------------------------------
// Fixture: scope = 'route_base'
// ---------------------------------------------------------------------------

console.log("\nmapSiteLayoutAssignmentRow — scope route_base");

{
  const r = mapSiteLayoutAssignmentRow({
    ...allScopeRow,
    scope: "route_base",
    route_base: "projects",
  });
  assert("scope route_base preserved", r.scope === "route_base");
  assert("routeBase mapped", r.routeBase === "projects");
  assert("pageId still undefined", r.pageId === undefined);
}

// ---------------------------------------------------------------------------
// Fixture: scope = 'content_type'
// ---------------------------------------------------------------------------

console.log("\nmapSiteLayoutAssignmentRow — scope content_type");

{
  const r = mapSiteLayoutAssignmentRow({
    ...allScopeRow,
    scope: "content_type",
    content_type_id: "ct-uuid-3",
  });
  assert("scope content_type preserved", r.scope === "content_type");
  assert("contentTypeId mapped", r.contentTypeId === "ct-uuid-3");
}

// ---------------------------------------------------------------------------
// Defensive fallbacks
// ---------------------------------------------------------------------------

console.log("\nmapSiteLayoutAssignmentRow — defensive fallbacks");

{
  const r = mapSiteLayoutAssignmentRow({ ...allScopeRow, slot: "weird_slot" });
  assert("unknown slot → footer fallback", r.slot === "footer");
}

{
  const r = mapSiteLayoutAssignmentRow({ ...allScopeRow, scope: "weird_scope" });
  assert("unknown scope → all fallback", r.scope === "all");
}

{
  const r = mapSiteLayoutAssignmentRow({ ...allScopeRow, is_active: false });
  assert("is_active false preserved", r.isActive === false);
}

{
  // Mapper does not mutate the input row.
  const original = { ...allScopeRow };
  const before = JSON.stringify(original);
  const r = mapSiteLayoutAssignmentRow(original);
  (r as { id: string }).id = "mutated";
  assert("row not mutated by mapper", JSON.stringify(original) === before);
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
