/**
 * Pure assertions for Header assignment MVP rules. Run:
 *   npx tsx src/lib/grid-cms/header-assignment-rules.assertions.ts
 */

import {
  DEFAULT_HEADER_ASSIGNMENT_PRIORITY,
  HEADER_ASSIGNMENT_SLOT,
  buildHeaderAssignmentInput,
  isHeaderAssignmentScope,
  normalizeHeaderAssignmentPriority,
} from "./header-assignment-rules";

let failures = 0;

function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("header-assignment-rules assertions");

const validPageIds = new Set(["page-1", "page-2"]);

check("all scope is accepted", isHeaderAssignmentScope("all"));
check("page scope is accepted", isHeaderAssignmentScope("page"));
check("route_base scope is rejected", !isHeaderAssignmentScope("route_base"));
check("content_type scope is rejected", !isHeaderAssignmentScope("content_type"));

check(
  "missing priority defaults to 100",
  normalizeHeaderAssignmentPriority(undefined) ===
    DEFAULT_HEADER_ASSIGNMENT_PRIORITY,
);
check("integer priority is accepted", normalizeHeaderAssignmentPriority(250) === 250);
check("negative priority is rejected", normalizeHeaderAssignmentPriority(-1) === null);
check("fractional priority is rejected", normalizeHeaderAssignmentPriority(2.5) === null);

{
  const result = buildHeaderAssignmentInput({
    componentId: " header-1 ",
    body: { scope: "all", pageId: "page-1", slot: "footer", site_id: "evil" },
    validPageIds,
  });
  check("all-scoped request succeeds", result.ok);
  if (result.ok) {
    const forcedSlot: string = result.input.slot;
    check("slot is forced to header", result.input.slot === HEADER_ASSIGNMENT_SLOT);
    check("client slot is ignored", forcedSlot !== "footer");
    check("client site_id is not copied", !("site_id" in result.input));
    check("all scope does not retain page target", result.input.pageId === undefined);
    check("component id is trimmed", result.input.componentId === "header-1");
  }
}

{
  const result = buildHeaderAssignmentInput({
    componentId: "header-1",
    body: { scope: "page", pageId: "page-2", priority: 150 },
    validPageIds,
  });
  check("page-scoped request succeeds for known page", result.ok);
  if (result.ok) {
    check("page target is preserved", result.input.pageId === "page-2");
    check("page priority is preserved", result.input.priority === 150);
  }
}

check(
  "page scope requires page target",
  buildHeaderAssignmentInput({
    componentId: "header-1",
    body: { scope: "page" },
    validPageIds,
  }).ok === false,
);
check(
  "page scope rejects unknown page",
  buildHeaderAssignmentInput({
    componentId: "header-1",
    body: { scope: "page", pageId: "page-404" },
    validPageIds,
  }).ok === false,
);
check(
  "unsupported scope is rejected",
  buildHeaderAssignmentInput({
    componentId: "header-1",
    body: { scope: "route_base", routeBase: "projects" },
    validPageIds,
  }).ok === false,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} header-assignment-rules assertion(s) failed.`);
  process.exit(1);
}

console.log("\n✓ header-assignment-rules assertions passed.");
