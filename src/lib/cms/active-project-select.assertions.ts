/** Assertions for active-project-select.ts. Run: npx tsx <thisfile> */
import { pickActiveProjectSlug } from "./active-project-select";

let failures = 0;
function check(label: string, cond: boolean): void {
  if (!cond) { failures += 1; console.error(`FAIL: ${label}`); }
}

const owned = ["alpha", "beta", "gamma"];

check("selected slug returned when owned", pickActiveProjectSlug("beta", owned) === "beta");
check("selected-but-not-owned falls back to first owned", pickActiveProjectSlug("intruder", owned) === "alpha");
check("no selection falls back to first owned", pickActiveProjectSlug(null, owned) === "alpha");
check("empty/whitespace selection falls back to first owned", pickActiveProjectSlug("   ", owned) === "alpha");
check("undefined selection falls back to first owned", pickActiveProjectSlug(undefined, owned) === "alpha");
check("no owned projects -> null", pickActiveProjectSlug("anything", []) === null);
check("no owned + no selection -> null", pickActiveProjectSlug(null, []) === null);
check("first owned respects given order", pickActiveProjectSlug(null, ["gamma", "alpha"]) === "gamma");
check("forged cookie cannot select an unowned slug", pickActiveProjectSlug("other-users-site", owned) !== "other-users-site");

if (failures > 0) { console.error(`\nactive-project-select.assertions: ${failures} FAILED`); process.exit(1); }
console.log("active-project-select.assertions: all passed");
