/**
 * X8H live round-trip QA on the SCRATCH page x8d-widget-style-qa only.
 * Backs up the original layout, writes spacingBox padding to one widget,
 * verifies the published preview renders logical padding, then RESTORES the
 * original layout. Real pages are never touched. Run: node tmp/x8h-qa-roundtrip.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const envContent = fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8");
const env = {};
envContent.split("\n").forEach((line) => {
  const l = line.trim();
  if (l && !l.startsWith("#")) { const p = l.split("="); env[p[0].trim()] = p.slice(1).join("=").trim(); }
});
const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY,
);

const SLUG = "x8d-widget-style-qa";
const BACKUP = path.resolve(process.cwd(), "tmp/x8h-roundtrip-backup.json");

const { data: page, error } = await supabase
  .from("pages").select("id, slug, status, layout").eq("slug", SLUG).maybeSingle();
if (error || !page) { console.error("scratch page not found", error); process.exit(1); }

// Back up original layout.
fs.writeFileSync(BACKUP, JSON.stringify(page.layout, null, 2));
console.log(`Backed up original layout → ${BACKUP}`);

// Find first widget; apply linked padding under style.spacingBox.
const layout = JSON.parse(JSON.stringify(page.layout));
const firstWidget = layout.sections?.[0]?.widgets?.[0];
if (!firstWidget) { console.error("no widget on scratch page"); process.exit(1); }
firstWidget.style = {
  ...(firstWidget.style ?? {}),
  spacingBox: { padding: { top: 32, right: 32, bottom: 32, left: 32, linked: true, unit: "px" } },
};
console.log(`Applying padding to widget ${firstWidget.id} (${firstWidget.type})`);

let exitCode = 0;
try {
  const { error: upErr } = await supabase.from("pages").update({ layout }).eq("id", page.id);
  if (upErr) throw upErr;

  // Fetch the published preview and look for the logical padding inline style.
  const res = await fetch(`http://localhost:3000/preview/${SLUG}`, { cache: "no-store" });
  const html = await res.text();
  const hasPadding = /padding-block-start:\s*32px/i.test(html) &&
                     /padding-inline-start:\s*32px/i.test(html);
  const hasMargin = /margin-block-start:|margin-inline-start:/i.test(html);
  console.log(`Preview HTTP ${res.status}`);
  console.log(`  ${hasPadding ? "✓" : "✗"} logical padding (padding-block-start/inline-start: 32px) present`);
  console.log(`  ${!hasMargin ? "✓" : "✗"} no margin logical props emitted`);
  if (!hasPadding || hasMargin) exitCode = 1;
} catch (e) {
  console.error("round-trip error", e);
  exitCode = 1;
} finally {
  // ALWAYS restore the original layout.
  const original = JSON.parse(fs.readFileSync(BACKUP, "utf-8"));
  const { error: restoreErr } = await supabase.from("pages").update({ layout: original }).eq("id", page.id);
  if (restoreErr) { console.error("RESTORE FAILED — manual restore from", BACKUP, restoreErr); exitCode = 1; }
  else console.log("Restored original scratch layout.");
}

console.log(exitCode === 0 ? "\n✓ X8H round-trip QA passed." : "\n✗ X8H round-trip QA failed.");
process.exit(exitCode);
