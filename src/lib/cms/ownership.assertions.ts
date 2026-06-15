/**
 * ownership.assertions — Phase S1 (project/workspace ownership, pure rule)
 *
 * Run: npx tsx src/lib/cms/ownership.assertions.ts
 *
 * Only the PURE access rule is covered here; `getCurrentUser` /
 * `getCurrentUserProfile` are auth/DB surfaces verified by hand + the DB smoke.
 */

import { isOwnedBy, accessibleToUser } from "./ownership-rules";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("ownership (S1) pure-rule assertions");

const USER = "user-1";
const OTHER = "user-2";

// --- isOwnedBy --------------------------------------------------------------
check("owner can access own resource", isOwnedBy(USER, USER));
check("non-owner cannot access owned resource", !isOwnedBy(USER, OTHER));
check("unowned (null) resource accessible to any signed-in user", isOwnedBy(null, USER));
check("unowned (undefined) resource accessible to any signed-in user", isOwnedBy(undefined, USER));
check("signed-out user accesses nothing (owned)", !isOwnedBy(USER, null));
check("signed-out user accesses nothing (even unowned)", !isOwnedBy(null, null));
check("signed-out (undefined) user accesses nothing", !isOwnedBy(null, undefined));

// --- accessibleToUser -------------------------------------------------------
{
  const records = [
    { id: "a", owner_id: USER },
    { id: "b", owner_id: OTHER },
    { id: "c", owner_id: null },
    { id: "d" }, // no owner_id key at all → treated as unowned
  ];
  const mine = accessibleToUser(records, USER);
  check("filters to owned + unowned for the user", mine.map((r) => r.id).join(",") === "a,c,d");
  check("excludes another user's owned record", !mine.some((r) => r.id === "b"));
  check("signed-out user gets nothing", accessibleToUser(records, null).length === 0);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} ownership assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ ownership (S1) pure-rule assertions passed.");
