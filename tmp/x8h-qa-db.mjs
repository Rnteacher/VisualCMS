/**
 * X8H read-only DB QA. Verifies real pages are untouched and no schema
 * violations exist. No writes. Run: node tmp/x8h-qa-db.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const envContent = fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8");
const env = {};
envContent.split("\n").forEach((line) => {
  const l = line.trim();
  if (l && !l.startsWith("#")) {
    const p = l.split("=");
    env[p[0].trim()] = p.slice(1).join("=").trim();
  }
});
const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY,
);

const EXPECTED = { "home-draft": 5, about: 6, projects: 5, contact: 4 };
const RGL_KEYS = ["x", "y", "w", "h"];
let problems = 0;
function fail(msg) { console.log(`  ✗ ${msg}`); problems++; }

const { data: pages, error } = await supabase
  .from("pages")
  .select("id, slug, title, layout");
if (error) { console.error(error); process.exit(1); }

console.log("=== Section counts ===");
for (const page of pages) {
  const count = page.layout?.sections?.length ?? 0;
  const exp = EXPECTED[page.slug];
  const tag = exp === undefined ? "(scratch/other)" : count === exp ? "OK" : `EXPECTED ${exp}`;
  if (exp !== undefined && count !== exp) fail(`${page.slug}: ${count} sections, expected ${exp}`);
  console.log(`  - ${page.slug.padEnd(28)} sections:${count} ${tag}`);
}

console.log("=== Widget/style/placement integrity (all pages) ===");
for (const page of pages) {
  for (const section of page.layout?.sections ?? []) {
    // No raw RGL coords on placements.
    for (const bp of ["desktop", "tablet", "mobile"]) {
      for (const pl of section.layouts?.[bp] ?? []) {
        for (const k of RGL_KEYS) {
          if (k in pl) fail(`${page.slug}/${section.id}: placement has raw RGL key '${k}'`);
        }
      }
    }
    for (const widget of section.widgets ?? []) {
      const props = widget.props ?? {};
      // Styling must never leak into props.
      if ("style" in props) fail(`${page.slug}: widget ${widget.id} has 'style' inside props`);
      if ("spacingBox" in props) fail(`${page.slug}: widget ${widget.id} has 'spacingBox' inside props`);
      if ("advanced" in props) fail(`${page.slug}: widget ${widget.id} has 'advanced' inside props`);
      // componentInstance must reference, not embed.
      if (widget.type === "componentInstance") {
        if ("layout" in props || "layoutJson" in props || "sections" in props)
          fail(`${page.slug}: componentInstance ${widget.id} embeds source layout`);
      }
      // No raw CSS strings in style.
      const styleJson = JSON.stringify(widget.style ?? {});
      if (/calc\(|var\(|;|!important|<style/i.test(styleJson))
        fail(`${page.slug}: widget ${widget.id} style has raw CSS: ${styleJson}`);
    }
  }
}

console.log(problems === 0 ? "\n✓ X8H DB QA passed — real pages intact, no violations." : `\n✗ ${problems} problem(s) found.`);
process.exit(problems === 0 ? 0 : 1);
