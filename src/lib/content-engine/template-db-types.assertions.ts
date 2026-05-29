/**
 * Assertion tests for template-db-types.ts pure mappers and helpers.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/template-db-types.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  mapContentTemplateRow,
  isValidRouteBase,
  isReservedRouteBase,
  normalizeRouteBase,
  type ContentTemplateRow,
} from "./template-db-types";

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
// mapContentTemplateRow tests
// ---------------------------------------------------------------------------

console.log("\nmapContentTemplateRow");

const baseRow: ContentTemplateRow = {
  id: "tpl-uuid-1",
  site_id: "site-uuid-1",
  content_type_id: "ct-uuid-1",
  page_id: "page-uuid-1",
  mode: "single",
  route_base: "projects",
  is_active: true,
  created_at: "2026-05-29T00:00:00Z",
  updated_at: "2026-05-29T00:00:00Z",
};

{
  const result = mapContentTemplateRow(baseRow);
  assertDeepEqual("maps all fields", result, {
    id: "tpl-uuid-1",
    siteId: "site-uuid-1",
    contentTypeId: "ct-uuid-1",
    pageId: "page-uuid-1",
    mode: "single",
    routeBase: "projects",
    isActive: true,
    createdAt: "2026-05-29T00:00:00Z",
    updatedAt: "2026-05-29T00:00:00Z",
  });
}

{
  const result = mapContentTemplateRow({ ...baseRow, mode: "archive" });
  assert("archive mode preserved", result.mode === "archive");
}

{
  const result = mapContentTemplateRow({ ...baseRow, mode: "listing" });
  assert("listing mode preserved", result.mode === "listing");
}

{
  // Unknown mode should fall back to "single" defensively.
  const result = mapContentTemplateRow({ ...baseRow, mode: "unknown_future_mode" });
  assert("unknown mode falls back to single", result.mode === "single");
}

{
  const result = mapContentTemplateRow({ ...baseRow, is_active: false });
  assert("is_active false preserved", result.isActive === false);
}

{
  const result = mapContentTemplateRow({ ...baseRow, route_base: "team" });
  assert("routeBase preserved", result.routeBase === "team");
}

{
  const result = mapContentTemplateRow({ ...baseRow, created_at: "2026-01-01T12:00:00Z" });
  assert("createdAt preserved", result.createdAt === "2026-01-01T12:00:00Z");
}

{
  // Verify the input row is not mutated by the mapper.
  const original = { ...baseRow };
  const before = JSON.stringify(original);
  const result = mapContentTemplateRow(original);
  // Modify the result to ensure it's a separate object.
  (result as { id: string }).id = "mutated";
  assert("row not mutated by mapper", JSON.stringify(original) === before);
}

// ---------------------------------------------------------------------------
// isValidRouteBase tests
// ---------------------------------------------------------------------------

console.log("\nisValidRouteBase");

assert("accepts 'projects'", isValidRouteBase("projects"));
assert("accepts 'team'", isValidRouteBase("team"));
assert("accepts 'posts'", isValidRouteBase("posts"));
assert("accepts 'project-archive'", isValidRouteBase("project-archive"));
assert("accepts 'news2026'", isValidRouteBase("news2026"));
assert("accepts single letter 'a'", isValidRouteBase("a"));

assert("rejects uppercase 'Projects'", !isValidRouteBase("Projects"));
assert("rejects uppercase 'PROJECTS'", !isValidRouteBase("PROJECTS"));
assert("rejects slash '/projects'", !isValidRouteBase("/projects"));
assert("rejects slash 'projects/sub'", !isValidRouteBase("projects/sub"));
assert("rejects empty string", !isValidRouteBase(""));
assert("rejects starts-with-digit '1projects'", !isValidRouteBase("1projects"));
assert("rejects starts-with-hyphen '-projects'", !isValidRouteBase("-projects"));
assert("rejects space 'my projects'", !isValidRouteBase("my projects"));
assert("rejects underscore 'my_projects'", !isValidRouteBase("my_projects"));

// Reserved words
assert("rejects reserved 'admin'", !isValidRouteBase("admin"));
assert("rejects reserved 'preview'", !isValidRouteBase("preview"));
assert("rejects reserved 'auth'", !isValidRouteBase("auth"));
assert("rejects reserved 'media'", !isValidRouteBase("media"));
assert("rejects reserved 'debug'", !isValidRouteBase("debug"));
assert("rejects reserved 'api'", !isValidRouteBase("api"));

// ---------------------------------------------------------------------------
// isReservedRouteBase tests
// ---------------------------------------------------------------------------

console.log("\nisReservedRouteBase");

assert("'admin' is reserved", isReservedRouteBase("admin"));
assert("'preview' is reserved", isReservedRouteBase("preview"));
assert("'auth' is reserved", isReservedRouteBase("auth"));
assert("'media' is reserved", isReservedRouteBase("media"));
assert("'debug' is reserved", isReservedRouteBase("debug"));
assert("'api' is reserved", isReservedRouteBase("api"));
assert("'projects' is not reserved", !isReservedRouteBase("projects"));
assert("'team' is not reserved", !isReservedRouteBase("team"));
assert("'' is not reserved", !isReservedRouteBase(""));

// ---------------------------------------------------------------------------
// normalizeRouteBase tests
// ---------------------------------------------------------------------------

console.log("\nnormalizeRouteBase");

assert("lowercases input", normalizeRouteBase("Projects") === "projects");
assert("trims leading whitespace", normalizeRouteBase("  projects") === "projects");
assert("trims trailing whitespace", normalizeRouteBase("projects  ") === "projects");
assert("trims and lowercases", normalizeRouteBase("  Projects  ") === "projects");
assert("preserves hyphens", normalizeRouteBase("Project-Archive") === "project-archive");
assert("empty string stays empty", normalizeRouteBase("") === "");
assert("whitespace-only becomes empty", normalizeRouteBase("   ") === "");

// Normalization output should then pass isValidRouteBase where appropriate.
assert(
  "normalized 'Projects' passes isValidRouteBase",
  isValidRouteBase(normalizeRouteBase("Projects")),
);
assert(
  "normalized '  team  ' passes isValidRouteBase",
  isValidRouteBase(normalizeRouteBase("  team  ")),
);
assert(
  "normalized 'Admin' is still reserved after normalize",
  !isValidRouteBase(normalizeRouteBase("Admin")),
);

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
