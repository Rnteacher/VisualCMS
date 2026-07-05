/** Assertions for project-slug.ts. Run: npx tsx <thisfile> */
import { slugifyProjectName, uniqueProjectSlug } from "./project-slug";

let failures = 0;
function check(label: string, cond: boolean): void {
  if (!cond) { failures += 1; console.error(`FAIL: ${label}`); }
}

// NOTE: inputs are ASCII-only on purpose (project-wide scan forbids Hebrew
// outside he.ts). Non-ASCII / Hebrew names hit the same "no a-z0-9 remain"
// fallback branch as a symbols-only string, exercised below.

// slugifyProjectName
check("lowercases + hyphenates", slugifyProjectName("My Cool Site") === "my-cool-site");
check("collapses non-alnum runs", slugifyProjectName("a  --  b!!c") === "a-b-c");
check("trims leading/trailing hyphens", slugifyProjectName("--Hello--") === "hello");
check("symbols-only name falls back to 'project' (same branch as non-ASCII)", slugifyProjectName("!!!  ###") === "project");
check("empty/non-string -> 'project'", slugifyProjectName("") === "project" && slugifyProjectName(null) === "project" && slugifyProjectName(42) === "project");
check("caps length at 40", slugifyProjectName("a".repeat(80)).length === 40);

// uniqueProjectSlug
check("returns base when free", uniqueProjectSlug("My Site", []) === "my-site");
check("suffixes -2 on first collision", uniqueProjectSlug("My Site", ["my-site"]) === "my-site-2");
check("skips to -3 when -2 also taken", uniqueProjectSlug("my-site", ["my-site", "my-site-2"]) === "my-site-3");
check("collision check is case-insensitive", uniqueProjectSlug("My Site", ["MY-SITE"]) === "my-site-2");
check("accepts a raw name as base", uniqueProjectSlug("Hello World!", ["hello-world"]) === "hello-world-2");
check("fallback names collide on 'project'", uniqueProjectSlug("###", ["project"]) === "project-2");

if (failures > 0) { console.error(`\nproject-slug.assertions: ${failures} FAILED`); process.exit(1); }
console.log("project-slug.assertions: all passed");
