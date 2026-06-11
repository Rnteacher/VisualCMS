/**
 * X7G-Activate — Part A read-only pre-activation audit. NO writes.
 * Run: node tmp/x7g-activate-audit.mjs
 *
 * Verifies baseline assignments active, X7G proof assignments inactive, proof
 * candidate components valid, real pages have no page-scoped header/footer
 * overrides, scratch may keep page-scoped overrides. Captures layout hashes.
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const env = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((l) => {
    l = l.trim();
    if (l && !l.startsWith("#")) {
      const p = l.split("=");
      env[p[0].trim()] = p.slice(1).join("=").trim();
    }
  });
const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY,
);

const BASE_HEADER_ASSIGN = "914fdd6e-ab66-4345-8171-2c1a9f55a214";
const BASE_FOOTER_ASSIGN = "aeea8705-917f-4633-9f35-c966e7c3ca89";
const BASE_HEADER_COMP = "0b73989b-ebbf-4e9d-b6ef-6939f80271af";
const BASE_FOOTER_COMP = "30154f99-41b3-46ff-8765-ad1515e20c2d";
const CAND_HEADER_COMP = "7154728c-7e20-4e57-8dbf-df673b19ddae";
const CAND_FOOTER_COMP = "fa4305dd-9fea-4e6f-96d4-1be0f45888a5";
const PROOF_HEADER_ASSIGN = "ea6b9e9a-ed92-4d36-86ec-9bf6486cfe25";
const PROOF_FOOTER_ASSIGN = "df1c1bf5-f6b1-499f-bd1a-fda5b2a19ab1";
const REAL_PAGES = ["home-draft", "about", "projects", "contact"];
const SCRATCH = "component-instance-scratch";
const EXPECTED_COUNTS = { "home-draft": 5, about: 6, projects: 5, contact: 4 };

const hash = (v) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);
let problems = 0;
const fail = (m) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m) => console.log(`  ✓ ${m}`);

// --- Sites ---
const { data: sites } = await sb.from("sites").select("id,slug");
const site = (sites ?? []).find((s) => s.slug === "local-site");
if (!site) { console.error("local-site not found"); process.exit(1); }

// --- All assignments for site ---
const { data: assigns } = await sb
  .from("site_layout_assignments")
  .select("*")
  .eq("site_id", site.id);
const byId = new Map((assigns ?? []).map((a) => [a.id, a]));

console.log("=== Part A.1 Baseline assignments active ===");
for (const [label, id, slot, comp] of [
  ["Header", BASE_HEADER_ASSIGN, "header", BASE_HEADER_COMP],
  ["Footer", BASE_FOOTER_ASSIGN, "footer", BASE_FOOTER_COMP],
]) {
  const a = byId.get(id);
  if (!a) { fail(`baseline ${label} assignment ${id} missing`); continue; }
  a.is_active ? ok(`baseline ${label} ${id} is_active=true`) : fail(`baseline ${label} ${id} not active`);
  a.scope === "all" ? ok(`baseline ${label} scope=all`) : fail(`baseline ${label} scope=${a.scope}`);
  a.priority === 100 ? ok(`baseline ${label} priority=100`) : fail(`baseline ${label} priority=${a.priority}`);
  a.slot === slot ? ok(`baseline ${label} slot=${slot}`) : fail(`baseline ${label} slot=${a.slot}`);
  a.component_id === comp ? ok(`baseline ${label} component matches`) : fail(`baseline ${label} component=${a.component_id}`);
}

console.log("=== Part A.2 X7G proof assignments inactive ===");
for (const [label, id] of [["Header", PROOF_HEADER_ASSIGN], ["Footer", PROOF_FOOTER_ASSIGN]]) {
  const a = byId.get(id);
  if (!a) { console.log(`  ℹ proof ${label} assignment ${id} not present (deleted?)`); continue; }
  a.is_active === false ? ok(`proof ${label} ${id} is_active=false`) : fail(`proof ${label} ${id} is_active=${a.is_active} (should be inactive)`);
}

console.log("=== Part A.3 Candidate components valid ===");
const { data: comps } = await sb
  .from("reusable_components")
  .select("id,name,category,status,is_archived,layout_json")
  .in("id", [CAND_HEADER_COMP, CAND_FOOTER_COMP, BASE_HEADER_COMP, BASE_FOOTER_COMP]);
const compById = new Map((comps ?? []).map((c) => [c.id, c]));
for (const [label, id, cat] of [["Header", CAND_HEADER_COMP, "header"], ["Footer", CAND_FOOTER_COMP, "footer"]]) {
  const c = compById.get(id);
  if (!c) { fail(`candidate ${label} component ${id} missing`); continue; }
  c.category === cat ? ok(`candidate ${label} category=${cat}`) : fail(`candidate ${label} category=${c.category}`);
  c.status === "published" ? ok(`candidate ${label} status=published`) : fail(`candidate ${label} status=${c.status}`);
  c.is_archived === false ? ok(`candidate ${label} not archived`) : fail(`candidate ${label} archived`);
}

console.log("=== Part A.4 Layout hashes (baseline capture) ===");
const hashes = {};
for (const [label, id] of [
  ["candHeader", CAND_HEADER_COMP], ["candFooter", CAND_FOOTER_COMP],
  ["baseHeader", BASE_HEADER_COMP], ["baseFooter", BASE_FOOTER_COMP],
]) {
  const c = compById.get(id);
  if (c) { hashes[label] = hash(c.layout_json); console.log(`  - ${label.padEnd(12)} ${id} hash=${hashes[label]}`); }
}

// --- Pages: section counts + page-scoped override check ---
console.log("=== Part A.5 Real pages: counts + no page-scoped header/footer overrides ===");
const { data: pages } = await sb.from("pages").select("id,slug,layout");
const pageBySlug = new Map((pages ?? []).map((p) => [p.slug, p]));
const pageScoped = (assigns ?? []).filter((a) => a.scope === "page" && a.is_active);
for (const slug of REAL_PAGES) {
  const p = pageBySlug.get(slug);
  if (!p) { fail(`page ${slug} missing`); continue; }
  const count = p.layout?.sections?.length ?? 0;
  const exp = EXPECTED_COUNTS[slug];
  count === exp ? ok(`${slug} sections=${count}`) : fail(`${slug} sections=${count} expected ${exp}`);
  hashes[`page:${slug}`] = hash(p.layout);
  console.log(`    page:${slug} layout hash=${hashes[`page:${slug}`]}`);
  const overrides = pageScoped.filter((a) => a.page_id === p.id);
  overrides.length === 0
    ? ok(`${slug} has no active page-scoped header/footer override`)
    : fail(`${slug} has ${overrides.length} active page-scoped override(s): ${overrides.map((o) => o.slot).join(",")}`);
}

console.log("=== Part A.6 Scratch page page-scoped overrides (informational) ===");
const scratch = pageBySlug.get(SCRATCH);
if (!scratch) {
  console.log(`  ℹ scratch page ${SCRATCH} not found`);
} else {
  const overrides = pageScoped.filter((a) => a.page_id === scratch.id);
  console.log(`  ℹ scratch has ${overrides.length} active page-scoped override(s): ${overrides.map((o) => `${o.slot}:${o.component_id.slice(0, 8)}(p${o.priority})`).join(", ") || "none"}`);
  hashes[`page:${SCRATCH}`] = hash(scratch.layout);
}

console.log("=== Full active assignment dump (slot/scope/priority/active) ===");
for (const a of (assigns ?? []).sort((x, y) => x.slot.localeCompare(y.slot) || y.priority - x.priority)) {
  console.log(`  ${a.is_active ? "ACTIVE  " : "inactive"} ${a.slot.padEnd(6)} ${a.scope.padEnd(11)} p${String(a.priority).padEnd(4)} comp=${a.component_id.slice(0, 8)} id=${a.id}`);
}

fs.writeFileSync(path.resolve(process.cwd(), "tmp/x7g-activate-baseline-hashes.json"), JSON.stringify(hashes, null, 2));
console.log(`\nWrote baseline hashes -> tmp/x7g-activate-baseline-hashes.json`);
console.log(problems === 0 ? "\n✓ Part A audit passed." : `\n✗ ${problems} problem(s) in audit.`);
process.exit(problems === 0 ? 0 : 1);
