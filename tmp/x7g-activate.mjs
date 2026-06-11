/**
 * X7G-Activate — Part B activation. Creates two NEW all-site priority-200
 * assignments mirroring createSiteLayoutAssignment's exact insert shape, for the
 * proven candidate Header/Footer components. Baseline p100 assignments are left
 * active as fallback; inactive X7G proof rows are NOT touched.
 *
 * Idempotent: if an active all-scope p200 assignment to the candidate already
 * exists for a slot, it is reused (no duplicate created).
 *
 * Run: node tmp/x7g-activate.mjs
 */
import { createClient } from "@supabase/supabase-js";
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

const CAND_HEADER_COMP = "7154728c-7e20-4e57-8dbf-df673b19ddae";
const CAND_FOOTER_COMP = "fa4305dd-9fea-4e6f-96d4-1be0f45888a5";
const BASE_HEADER_ASSIGN = "914fdd6e-ab66-4345-8171-2c1a9f55a214";
const BASE_FOOTER_ASSIGN = "aeea8705-917f-4633-9f35-c966e7c3ca89";

const { data: sites } = await sb.from("sites").select("id,slug");
const site = sites.find((s) => s.slug === "local-site");
if (!site) { console.error("local-site not found"); process.exit(1); }

// Guard: baseline must still be active before we touch anything.
const { data: existing } = await sb
  .from("site_layout_assignments")
  .select("*")
  .eq("site_id", site.id);
const base = (id) => existing.find((a) => a.id === id);
if (!base(BASE_HEADER_ASSIGN)?.is_active || !base(BASE_FOOTER_ASSIGN)?.is_active) {
  console.error("Refusing to activate: a baseline assignment is not active.");
  process.exit(1);
}

const result = {};

async function activateSlot(label, slot, componentId) {
  // Reuse an already-active all-scope p200 assignment to this candidate if present.
  const dup = existing.find(
    (a) =>
      a.slot === slot &&
      a.scope === "all" &&
      a.priority === 200 &&
      a.component_id === componentId &&
      a.is_active === true,
  );
  if (dup) {
    console.log(`  ℹ ${label}: active all/p200 assignment already exists -> ${dup.id} (reused)`);
    result[label] = { id: dup.id, created: false };
    return;
  }

  // Mirror createSiteLayoutAssignment: targets forced null for scope=all.
  const { data, error } = await sb
    .from("site_layout_assignments")
    .insert({
      site_id: site.id,
      slot,
      component_id: componentId,
      scope: "all",
      page_id: null,
      route_base: null,
      content_type_id: null,
      priority: 200,
    })
    .select("*")
    .single();
  if (error) { console.error(`  ✗ ${label} insert failed: ${error.message}`); process.exit(1); }
  console.log(`  ✓ ${label}: created all/p200 assignment -> ${data.id} (comp ${componentId})`);
  result[label] = { id: data.id, created: true };
}

console.log("=== Part B activation ===");
await activateSlot("header", "header", CAND_HEADER_COMP);
await activateSlot("footer", "footer", CAND_FOOTER_COMP);

fs.writeFileSync(
  path.resolve(process.cwd(), "tmp/x7g-activate-result.json"),
  JSON.stringify(result, null, 2),
);
console.log("\nActive p200 Header assignment:", result.header.id);
console.log("Active p200 Footer assignment:", result.footer.id);
console.log("Baseline p100 Header assignment still active:", BASE_HEADER_ASSIGN);
console.log("Baseline p100 Footer assignment still active:", BASE_FOOTER_ASSIGN);
console.log("Wrote tmp/x7g-activate-result.json");
