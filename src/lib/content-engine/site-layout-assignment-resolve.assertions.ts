/**
 * Assertion tests for site-layout-assignment-resolve.ts pure helpers.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/site-layout-assignment-resolve.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  assignmentMatchesContext,
  compareSiteLayoutAssignmentPrecedence,
  orderSiteLayoutAssignmentCandidates,
  type SiteLayoutAssignmentContext,
} from "./site-layout-assignment-resolve";
import type {
  SiteLayoutAssignment,
  SiteLayoutAssignmentScope,
  SiteLayoutSlot,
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
// Fixture builder
// ---------------------------------------------------------------------------

let seq = 0;
function makeAssignment(
  partial: Partial<SiteLayoutAssignment> & {
    slot: SiteLayoutSlot;
    scope: SiteLayoutAssignmentScope;
  },
): SiteLayoutAssignment {
  seq += 1;
  return {
    id: partial.id ?? `a-${seq}`,
    siteId: "site-1",
    slot: partial.slot,
    componentId: partial.componentId ?? `cmp-${seq}`,
    scope: partial.scope,
    pageId: partial.pageId,
    routeBase: partial.routeBase,
    contentTypeId: partial.contentTypeId,
    priority: partial.priority ?? 100,
    isActive: partial.isActive ?? true,
    createdAt: partial.createdAt ?? `2026-05-31T00:00:0${seq % 10}Z`,
    updatedAt: partial.updatedAt ?? "2026-05-31T00:00:00Z",
  };
}

// ---------------------------------------------------------------------------
// assignmentMatchesContext
// ---------------------------------------------------------------------------

console.log("\nassignmentMatchesContext");

{
  const all = makeAssignment({ slot: "header", scope: "all" });
  assert("scope=all matches empty context", assignmentMatchesContext(all, {}));
  assert(
    "scope=all matches any context",
    assignmentMatchesContext(all, { pageId: "p1", routeBase: "projects" }),
  );
}

{
  const pageA = makeAssignment({ slot: "header", scope: "page", pageId: "p1" });
  assert(
    "scope=page matches same pageId",
    assignmentMatchesContext(pageA, { pageId: "p1" }),
  );
  assert(
    "scope=page rejects different pageId",
    !assignmentMatchesContext(pageA, { pageId: "p2" }),
  );
  assert(
    "scope=page rejects missing pageId",
    !assignmentMatchesContext(pageA, {}),
  );
}

{
  const rb = makeAssignment({ slot: "footer", scope: "route_base", routeBase: "projects" });
  assert(
    "scope=route_base matches same routeBase",
    assignmentMatchesContext(rb, { routeBase: "projects" }),
  );
  assert(
    "scope=route_base rejects different routeBase",
    !assignmentMatchesContext(rb, { routeBase: "team" }),
  );
}

{
  const ct = makeAssignment({ slot: "footer", scope: "content_type", contentTypeId: "ct-1" });
  assert(
    "scope=content_type matches same contentTypeId",
    assignmentMatchesContext(ct, { contentTypeId: "ct-1" }),
  );
  assert(
    "scope=content_type rejects different contentTypeId",
    !assignmentMatchesContext(ct, { contentTypeId: "ct-2" }),
  );
}

// ---------------------------------------------------------------------------
// compareSiteLayoutAssignmentPrecedence
// ---------------------------------------------------------------------------

console.log("\ncompareSiteLayoutAssignmentPrecedence");

{
  const page = makeAssignment({ slot: "header", scope: "page", pageId: "p1" });
  const all = makeAssignment({ slot: "header", scope: "all" });
  assert("page beats all (negative)", compareSiteLayoutAssignmentPrecedence(page, all) < 0);
  assert("all loses to page (positive)", compareSiteLayoutAssignmentPrecedence(all, page) > 0);
}

{
  const ct = makeAssignment({ slot: "header", scope: "content_type", contentTypeId: "ct-1" });
  const rb = makeAssignment({ slot: "header", scope: "route_base", routeBase: "projects" });
  assert("content_type beats route_base", compareSiteLayoutAssignmentPrecedence(ct, rb) < 0);
}

{
  const rb = makeAssignment({ slot: "header", scope: "route_base", routeBase: "projects" });
  const all = makeAssignment({ slot: "header", scope: "all" });
  assert("route_base beats all", compareSiteLayoutAssignmentPrecedence(rb, all) < 0);
}

{
  // Same scope: higher priority wins.
  const hi = makeAssignment({ slot: "header", scope: "all", priority: 200 });
  const lo = makeAssignment({ slot: "header", scope: "all", priority: 50 });
  assert("higher priority beats lower (same scope)", compareSiteLayoutAssignmentPrecedence(hi, lo) < 0);
  assert("lower priority loses (same scope)", compareSiteLayoutAssignmentPrecedence(lo, hi) > 0);
}

{
  // Same scope, same priority: newer createdAt wins.
  const older = makeAssignment({ slot: "header", scope: "all", priority: 100, createdAt: "2026-05-01T00:00:00Z" });
  const newer = makeAssignment({ slot: "header", scope: "all", priority: 100, createdAt: "2026-05-31T00:00:00Z" });
  assert("newer createdAt beats older (tie)", compareSiteLayoutAssignmentPrecedence(newer, older) < 0);
}

// ---------------------------------------------------------------------------
// orderSiteLayoutAssignmentCandidates
// ---------------------------------------------------------------------------

console.log("\norderSiteLayoutAssignmentCandidates");

{
  // Mixed slots + scopes; page context p1, routeBase projects.
  const assignments: SiteLayoutAssignment[] = [
    makeAssignment({ id: "all-h", slot: "header", scope: "all", priority: 100 }),
    makeAssignment({ id: "page-h", slot: "header", scope: "page", pageId: "p1", priority: 100 }),
    makeAssignment({ id: "rb-h", slot: "header", scope: "route_base", routeBase: "projects", priority: 100 }),
    makeAssignment({ id: "footer-all", slot: "footer", scope: "all", priority: 100 }),
    makeAssignment({ id: "page-other", slot: "header", scope: "page", pageId: "p999", priority: 100 }),
  ];
  const ctx: SiteLayoutAssignmentContext = { pageId: "p1", routeBase: "projects" };

  const headerCandidates = orderSiteLayoutAssignmentCandidates(assignments, "header", ctx);
  assert("header candidates exclude footer + non-matching page", headerCandidates.length === 3);
  assert("header winner is page-scoped", headerCandidates[0]?.id === "page-h");
  assert("header second is route_base", headerCandidates[1]?.id === "rb-h");
  assert("header third is all", headerCandidates[2]?.id === "all-h");

  const footerCandidates = orderSiteLayoutAssignmentCandidates(assignments, "footer", ctx);
  assert("footer candidates only footer slot", footerCandidates.length === 1);
  assert("footer winner is footer-all", footerCandidates[0]?.id === "footer-all");
}

{
  // Inactive assignment is ignored.
  const assignments: SiteLayoutAssignment[] = [
    makeAssignment({ id: "inactive-page", slot: "header", scope: "page", pageId: "p1", isActive: false }),
    makeAssignment({ id: "active-all", slot: "header", scope: "all", isActive: true }),
  ];
  const candidates = orderSiteLayoutAssignmentCandidates(assignments, "header", { pageId: "p1" });
  assert("inactive assignment excluded", candidates.length === 1);
  assert("active all-scope remains", candidates[0]?.id === "active-all");
}

{
  // Same scope, higher priority ordered first.
  const assignments: SiteLayoutAssignment[] = [
    makeAssignment({ id: "lo", slot: "footer", scope: "all", priority: 10 }),
    makeAssignment({ id: "hi", slot: "footer", scope: "all", priority: 999 }),
    makeAssignment({ id: "mid", slot: "footer", scope: "all", priority: 100 }),
  ];
  const candidates = orderSiteLayoutAssignmentCandidates(assignments, "footer", {});
  assert("highest priority first", candidates[0]?.id === "hi");
  assert("mid priority second", candidates[1]?.id === "mid");
  assert("lowest priority last", candidates[2]?.id === "lo");
}

{
  // No matching assignments → empty.
  const assignments: SiteLayoutAssignment[] = [
    makeAssignment({ id: "page-only", slot: "header", scope: "page", pageId: "other" }),
  ];
  const candidates = orderSiteLayoutAssignmentCandidates(assignments, "header", { pageId: "p1" });
  assert("no match → empty list", candidates.length === 0);
}

{
  // Does not mutate input array.
  const assignments: SiteLayoutAssignment[] = [
    makeAssignment({ id: "x", slot: "header", scope: "all", priority: 1 }),
    makeAssignment({ id: "y", slot: "header", scope: "all", priority: 2 }),
  ];
  const before = assignments.map((a) => a.id).join(",");
  orderSiteLayoutAssignmentCandidates(assignments, "header", {});
  const after = assignments.map((a) => a.id).join(",");
  assert("input array not mutated", before === after);
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
