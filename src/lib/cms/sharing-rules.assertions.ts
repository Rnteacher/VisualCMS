/**
 * sharing-rules.assertions — Phase S2 (unit sharing, pure resolver)
 *
 * Run: npx tsx src/lib/cms/sharing-rules.assertions.ts
 *
 * Only the PURE resolver is covered; the service-role DAL + cross-account flow
 * are verified by the two-user DB smoke + owner hand-check.
 */

import {
  resolveEffectivePermission,
  strongerPermission,
  canView,
  canEdit,
} from "./sharing-rules";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("sharing-rules (S2) pure-resolver assertions");

const OWNER = "owner-1";
const ALICE = "alice";
const BOB = "bob";

// --- strongerPermission -----------------------------------------------------
check("owner beats edit", strongerPermission("owner", "edit") === "owner");
check("edit beats view", strongerPermission("edit", "view") === "edit");
check("null is weakest", strongerPermission(null, "view") === "view" && strongerPermission("view", null) === "view");
check("null vs null is null", strongerPermission(null, null) === null);

// --- ownership --------------------------------------------------------------
check("owner resolves to owner", resolveEffectivePermission({ ownerId: OWNER, userId: OWNER }) === "owner");
check("non-owner with no shares gets null", resolveEffectivePermission({ ownerId: OWNER, userId: ALICE }) === null);
check("signed-out gets null even as owner id", resolveEffectivePermission({ ownerId: OWNER, userId: null }) === null);

// --- direct shares ----------------------------------------------------------
{
  const directShares = [
    { userId: ALICE, permission: "view" as const },
    { userId: BOB, permission: "edit" as const },
  ];
  check("shared viewer gets view", resolveEffectivePermission({ ownerId: OWNER, userId: ALICE, directShares }) === "view");
  check("shared editor gets edit", resolveEffectivePermission({ ownerId: OWNER, userId: BOB, directShares }) === "edit");
  check("unrelated user still null", resolveEffectivePermission({ ownerId: OWNER, userId: "carol", directShares }) === null);
  check("owner overrides a self view-share", resolveEffectivePermission({ ownerId: ALICE, userId: ALICE, directShares }) === "owner");
}

// --- strongest share wins ---------------------------------------------------
{
  const directShares = [{ userId: ALICE, permission: "view" as const }];
  const teamShares = [{ userId: ALICE, permission: "edit" as const }];
  check("a stronger team share upgrades a direct view", resolveEffectivePermission({ ownerId: OWNER, userId: ALICE, directShares, teamShares }) === "edit");
}

// --- canView / canEdit ------------------------------------------------------
check("canView true for owner/edit/view", canView("owner") && canView("edit") && canView("view"));
check("canView false for null", !canView(null));
check("canEdit true for owner/edit only", canEdit("owner") && canEdit("edit") && !canEdit("view") && !canEdit(null));

if (failures > 0) {
  console.error(`\n✗ ${failures} sharing-rules assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ sharing-rules (S2) pure-resolver assertions passed.");
