/**
 * X7G-Activate — Part C (resolver) + Part D (preview) QA. Read-only.
 * Run: node tmp/x7g-activate-qa.mjs   (dev server must be on :3000)
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const env = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((l) => { l = l.trim(); if (l && !l.startsWith("#")) { const p = l.split("="); env[p[0].trim()] = p.slice(1).join("=").trim(); } });
const SECRET = env.SUPABASE_SECRET_KEY;
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321", SECRET);

const CAND_HEADER = "7154728c-7e20-4e57-8dbf-df673b19ddae";
const CAND_FOOTER = "fa4305dd-9fea-4e6f-96d4-1be0f45888a5";
const SCRATCH_HEADER = "ed01da09-27e9-438b-991b-140533be60b1";
const SCRATCH_FOOTER = "b04aa9ed-1bc4-49cb-b214-664deeffbb78";
const REAL = ["home-draft", "about", "projects", "contact"];
const SCRATCH = "component-instance-scratch";
const EXPECTED = { "home-draft": 5, about: 6, projects: 5, contact: 4 };

let problems = 0;
const fail = (m) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m) => console.log(`  ✓ ${m}`);

// ---- Build resolver inputs from DB ----
const { data: sites } = await sb.from("sites").select("id,slug");
const site = sites.find((s) => s.slug === "local-site");
const { data: assigns } = await sb.from("site_layout_assignments").select("*").eq("site_id", site.id).eq("is_active", true);
const { data: pages } = await sb.from("pages").select("id,slug,layout");
const pageBySlug = new Map(pages.map((p) => [p.slug, p]));
const { data: comps } = await sb.from("reusable_components").select("id,status,is_archived");
const usable = new Set(comps.filter((c) => c.status === "published" && !c.is_archived).map((c) => c.id));

const SCOPE_RANK = { page: 0, content_type: 1, route_base: 2, all: 3 };
function matches(a, ctx) {
  if (a.scope === "all") return true;
  if (a.scope === "page") return !!ctx.pageId && a.page_id === ctx.pageId;
  return false;
}
function resolve(slot, ctx) {
  const cands = assigns
    .filter((a) => a.slot === slot && matches(a, ctx))
    .sort((x, y) => (SCOPE_RANK[x.scope] - SCOPE_RANK[y.scope]) || (y.priority - x.priority) || y.created_at.localeCompare(x.created_at));
  for (const c of cands) if (usable.has(c.component_id)) return c.component_id;
  return null;
}

console.log("=== Part C: resolver winners ===");
for (const slug of REAL) {
  const p = pageBySlug.get(slug);
  const h = resolve("header", { pageId: p.id });
  const f = resolve("footer", { pageId: p.id });
  h === CAND_HEADER ? ok(`${slug} header resolves candidate p200 (${h.slice(0, 8)})`) : fail(`${slug} header resolved ${h}`);
  f === CAND_FOOTER ? ok(`${slug} footer resolves candidate p200 (${f.slice(0, 8)})`) : fail(`${slug} footer resolved ${f}`);
}
{
  const p = pageBySlug.get(SCRATCH);
  const h = resolve("header", { pageId: p.id });
  const f = resolve("footer", { pageId: p.id });
  h === SCRATCH_HEADER ? ok(`scratch header keeps page-scoped X5 override (${h.slice(0, 8)})`) : fail(`scratch header resolved ${h}`);
  f === SCRATCH_FOOTER ? ok(`scratch footer keeps page-scoped X5 override (${f.slice(0, 8)})`) : fail(`scratch footer resolved ${f}`);
}

// ---- Part D: preview HTML ----
const RGL = /react-grid-layout|ReactGridLayout|react-resizable-handle|WidthProvider/;
const ERRMARK = /Application error: a server-side exception|Internal Server Error|Unhandled Runtime Error|__next_error__/;
function sliceSlot(html, name) {
  const start = html.indexOf(`data-site-layout-slot="${name}"`);
  if (start < 0) return "";
  const after = html.slice(start + 30);
  const idx = after.indexOf("data-site-layout-slot=");
  return html.slice(start, start + 30 + (idx > 0 ? idx : 6000));
}

console.log("\n=== Part D: preview QA ===");
for (const slug of [...REAL, SCRATCH]) {
  const res = await fetch(`http://localhost:3000/preview/${slug}`);
  const html = await res.text();
  res.status === 200 ? ok(`${slug} HTTP 200`) : fail(`${slug} HTTP ${res.status}`);
  const hc = (html.match(/data-site-layout-slot="header"/g) || []).length;
  const fc = (html.match(/data-site-layout-slot="footer"/g) || []).length;
  hc === 1 ? ok(`${slug} exactly 1 header wrapper`) : fail(`${slug} ${hc} header wrappers`);
  fc === 1 ? ok(`${slug} exactly 1 footer wrapper`) : fail(`${slug} ${fc} footer wrappers`);
  RGL.test(html) ? fail(`${slug} RGL marker leaked`) : ok(`${slug} no RGL markers`);
  ERRMARK.test(html) ? fail(`${slug} runtime error marker`) : ok(`${slug} no runtime error markers`);
  (SECRET && html.includes(SECRET)) ? fail(`${slug} SECRET KEY leaked`) : ok(`${slug} no secret leakage`);

  const hdr = sliceSlot(html, "header");
  const ftr = sliceSlot(html, "footer");
  if (REAL.includes(slug)) {
    hdr.includes("cms-themed-button") ? ok(`${slug} header shows candidate (button present)`) : fail(`${slug} header missing candidate button`);
    (ftr.includes("cms-themed-button") && !ftr.includes("info@chamama"))
      ? ok(`${slug} footer shows candidate (no baseline email)`) : fail(`${slug} footer not candidate (baseline email present=${ftr.includes("info@chamama")})`);
  } else {
    hdr.includes("X5 כותרת עליונה מוקצית") ? ok(`${slug} header keeps X5 override`) : fail(`${slug} header lost X5 override`);
    ftr.includes("X5 כותרת תחתונה מוקצית") ? ok(`${slug} footer keeps X5 override`) : fail(`${slug} footer lost X5 override`);
  }
}

console.log("\n=== Section counts (DB) ===");
for (const slug of REAL) {
  const c = pageBySlug.get(slug).layout?.sections?.length ?? 0;
  c === EXPECTED[slug] ? ok(`${slug} sections=${c}`) : fail(`${slug} sections=${c} expected ${EXPECTED[slug]}`);
}

console.log(problems === 0 ? "\n✓ Part C/D QA passed." : `\n✗ ${problems} problem(s).`);
process.exit(problems === 0 ? 0 : 1);
