/**
 * Pure assertions for Footer assignment MVP rules. Run:
 *   npx tsx src/lib/grid-cms/footer-assignment-rules.assertions.ts
 */

import {
  DEFAULT_FOOTER_ASSIGNMENT_PRIORITY,
  FOOTER_ASSIGNMENT_SLOT,
  buildFooterAssignmentInput,
  isFooterAssignmentScope,
  normalizeFooterAssignmentPriority,
} from "./footer-assignment-rules";

let failures = 0;

function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("footer-assignment-rules assertions");

const validPageIds = new Set(["page-1", "page-2"]);

check("all scope is accepted", isFooterAssignmentScope("all"));
check("page scope is accepted", isFooterAssignmentScope("page"));
check("route_base scope is rejected", !isFooterAssignmentScope("route_base"));
check("content_type scope is rejected", !isFooterAssignmentScope("content_type"));

check(
  "missing priority defaults to 100",
  normalizeFooterAssignmentPriority(undefined) ===
    DEFAULT_FOOTER_ASSIGNMENT_PRIORITY,
);
check("integer priority is accepted", normalizeFooterAssignmentPriority(250) === 250);
check("negative priority is rejected", normalizeFooterAssignmentPriority(-1) === null);
check("fractional priority is rejected", normalizeFooterAssignmentPriority(2.5) === null);

{
  const result = buildFooterAssignmentInput({
    componentId: " footer-1 ",
    body: { scope: "all", pageId: "page-1", slot: "header", site_id: "evil" },
    validPageIds,
  });
  check("all-scoped request succeeds", result.ok);
  if (result.ok) {
    const forcedSlot: string = result.input.slot;
    check("slot is forced to footer", result.input.slot === FOOTER_ASSIGNMENT_SLOT);
    check("client slot is ignored", forcedSlot !== "header");
    check("client site_id is not copied", !("site_id" in result.input));
    check("all scope does not retain page target", result.input.pageId === undefined);
    check("component id is trimmed", result.input.componentId === "footer-1");
  }
}

{
  const result = buildFooterAssignmentInput({
    componentId: "footer-1",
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
  buildFooterAssignmentInput({
    componentId: "footer-1",
    body: { scope: "page" },
    validPageIds,
  }).ok === false,
);
check(
  "page scope rejects unknown page",
  buildFooterAssignmentInput({
    componentId: "footer-1",
    body: { scope: "page", pageId: "page-404" },
    validPageIds,
  }).ok === false,
);
check(
  "unsupported scope is rejected",
  buildFooterAssignmentInput({
    componentId: "footer-1",
    body: { scope: "route_base", routeBase: "projects" },
    validPageIds,
  }).ok === false,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} footer-assignment-rules assertion(s) failed.`);
  process.exit(1);
}

console.log("\n✓ footer-assignment-rules assertions passed.");
