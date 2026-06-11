/**
 * X7G-Activate — Part E page/content safety. Read-only.
 * Compares current layout hashes against tmp/x7g-activate-baseline-hashes.json
 * (captured pre-activation) and verifies only site_layout_assignments changed.
 * Run: node tmp/x7g-activate-safety.mjs
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const env = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n").forEach((l) => { l = l.trim(); if (l && !l.startsWith("#")) { const p = l.split("="); env[p[0].trim()] = p.slice(1).join("=").trim(); } });
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321", env.SUPABASE_SECRET_KEY);

const baseline = JSON.parse(fs.readFileSync("tmp/x7g-activate-baseline-hashes.json", "utf-8"));
const NEW_HEADER = "8262e643-8979-4a8c-9b4d-e7de3973a7ce";
const NEW_FOOTER = "74381afc-5589-489e-8aab-7cd3bf776aa9";
const BASE_HEADER_ASSIGN = "914fdd6e-ab66-4345-8171-2c1a9f55a214";
const BASE_FOOTER_ASSIGN = "aeea8705-917f-4633-9f35-c966e7c3ca89";
const COMP = { candHeader: "7154728c-7e20-4e57-8dbf-df673b19ddae", candFooter: "fa4305dd-9fea-4e6f-96d4-1be0f45888a5", baseHeader: "0b73989b-ebbf-4e9d-b6ef-6939f80271af", baseFooter: "30154f99-41b3-46ff-8765-ad1515e20c2d" };
const PAGES = ["home-draft", "about", "projects", "contact", "component-instance-scratch"];

const hash = (v) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);
let problems = 0;
const fail = (m) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m) => console.log(`  ✓ ${m}`);

const { data: sites } = await sb.from("sites").select("id,slug");
const site = sites.find((s) => s.slug === "local-site");

console.log("=== Part E.1 Page layout hashes unchanged ===");
const { data: pages } = await sb.from("pages").select("id,slug,layout");
for (const slug of PAGES) {
  const p = pages.find((x) => x.slug === slug);
  const h = hash(p.layout);
  h === baseline[`page:${slug}`] ? ok(`${slug} layout hash unchanged (${h})`) : fail(`${slug} layout hash CHANGED ${baseline[`page:${slug}`]} -> ${h}`);
}

console.log("=== Part E.2 Component layout hashes unchanged ===");
const { data: comps } = await sb.from("reusable_components").select("id,layout_json").in("id", Object.values(COMP));
for (const [label, id] of Object.entries(COMP)) {
  const c = comps.find((x) => x.id === id);
  const h = hash(c.layout_json);
  h === baseline[label] ? ok(`${label} layout hash unchanged (${h})`) : fail(`${label} layout hash CHANGED ${baseline[label]} -> ${h}`);
}

console.log("=== Part E.3 Only intended scope=all assignments active ===");
const { data: assigns } = await sb.from("site_layout_assignments").select("*").eq("site_id", site.id).eq("is_active", true);
const allScope = assigns.filter((a) => a.scope === "all").map((a) => a.id).sort();
const expectedAll = [BASE_HEADER_ASSIGN, BASE_FOOTER_ASSIGN, NEW_HEADER, NEW_FOOTER].sort();
JSON.stringify(allScope) === JSON.stringify(expectedAll)
  ? ok(`active scope=all set is exactly baseline pair + new activation pair (${allScope.length})`)
  : fail(`active scope=all mismatch. got ${allScope.join(",")}`);

console.log("=== Part E.4 New assignments are correct ===");
const nh = assigns.find((a) => a.id === NEW_HEADER);
const nf = assigns.find((a) => a.id === NEW_FOOTER);
(nh && nh.slot === "header" && nh.scope === "all" && nh.priority === 200 && nh.component_id === COMP.candHeader && nh.page_id === null)
  ? ok("new Header assignment: header/all/p200 -> candidate, no page target") : fail(`new Header assignment wrong: ${JSON.stringify(nh)}`);
(nf && nf.slot === "footer" && nf.scope === "all" && nf.priority === 200 && nf.component_id === COMP.candFooter && nf.page_id === null)
  ? ok("new Footer assignment: footer/all/p200 -> candidate, no page target") : fail(`new Footer assignment wrong: ${JSON.stringify(nf)}`);

console.log("=== Part E.5 No unexpected page-scoped assignments created ===");
const pageScoped = assigns.filter((a) => a.scope === "page").map((a) => a.id).sort();
// Pre-activation active page-scoped (from audit): scratch x2 + cards-retry-scratch x2 = 4
const expectedPageScoped = [
  "b22268f0-6ccd-461b-b1fe-045d52b68f4a", "6f3dea8c-f709-42cc-8ff2-7a88a7af17b4",
  "41bfa28c-4346-45c9-a81f-4fb4bca5f01e", "cf4d7bbf-4a59-4400-858e-bd76b99006e5",
].sort();
JSON.stringify(pageScoped) === JSON.stringify(expectedPageScoped)
  ? ok(`active page-scoped set unchanged (${pageScoped.length} pre-existing, none created)`)
  : fail(`page-scoped set changed. got ${pageScoped.join(",")}`);

console.log("=== Part E.6 Baseline assignments still active (fallback) ===");
[BASE_HEADER_ASSIGN, BASE_FOOTER_ASSIGN].forEach((id) => {
  const a = assigns.find((x) => x.id === id);
  a && a.priority === 100 ? ok(`baseline ${id} still active at p100`) : fail(`baseline ${id} not active p100`);
});

console.log(problems === 0 ? "\n✓ Part E page/content safety passed." : `\n✗ ${problems} problem(s).`);
process.exit(problems === 0 ? 0 : 1);
