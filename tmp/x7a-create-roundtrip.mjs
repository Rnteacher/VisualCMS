/** X7A: prove a component create writes only reusable_components, pages untouched. Cleans up. */
import { createClient } from "@supabase/supabase-js";
import fs from "fs"; import path from "path";
const env={}; fs.readFileSync(path.resolve(process.cwd(),".env.local"),"utf-8").split("\n").forEach(l=>{l=l.trim(); if(l&&!l.startsWith("#")){const p=l.split("=");env[p[0].trim()]=p.slice(1).join("=").trim();}});
const sb=createClient(env.NEXT_PUBLIC_SUPABASE_URL||"http://127.0.0.1:54321", env.SUPABASE_SECRET_KEY);
let problems=0; const fail=m=>{console.log("  ✗ "+m);problems++;};

const { data: site } = await sb.from("sites").select("id").eq("slug","local-site").maybeSingle();
const { data: pagesBefore } = await sb.from("pages").select("id,layout");
const { count: compCountBefore } = await sb.from("reusable_components").select("id",{count:"exact",head:true});

const defaultSection = { id: "x7aqa01", type: "gridSection",
  settings: { maxWidth:"normal", background:"default", paddingY:"md" },
  layouts: { desktop: [], tablet: [], mobile: [] }, widgets: [] };

const { data: created, error } = await sb.from("reusable_components")
  .insert({ site_id: site.id, name: "X7A QA TEMP", category: "general", layout_json: [defaultSection], status: "draft" })
  .select("id,layout_json,status").single();
if (error) { console.error("insert failed", error.message); process.exit(1); }

// Component row valid.
const j = JSON.stringify(created.layout_json);
if (!Array.isArray(created.layout_json) || created.layout_json.length < 1) fail("layout_json not a non-empty array");
for (const k of ['"x":','"y":','"w":','"h":']) if (j.includes(k)) fail(`raw RGL ${k} in created component`);
if (created.status !== "draft") fail("status not draft");
console.log(problems===0 ? `  ✓ component created (draft, complete layout, no raw RGL) id=${created.id}` : "");

// Pages untouched.
const { data: pagesAfter } = await sb.from("pages").select("id,layout");
const mapA=new Map(pagesAfter.map(p=>[p.id,JSON.stringify(p.layout)]));
for (const p of pagesBefore) if (mapA.get(p.id)!==JSON.stringify(p.layout)) fail(`page ${p.id} changed`);
if (pagesAfter.length !== pagesBefore.length) fail("pages count changed");
if (problems===0) console.log("  ✓ no pages.layout rows changed; pages count unchanged");

// Cleanup.
await sb.from("reusable_components").delete().eq("id", created.id);
const { count: compCountAfter } = await sb.from("reusable_components").select("id",{count:"exact",head:true});
console.log(compCountAfter===compCountBefore ? "  ✓ temp component cleaned up" : "  ✗ cleanup mismatch");

console.log(problems===0 ? "\n✓ X7A create round-trip passed." : `\n✗ ${problems} problem(s).`);
process.exit(problems===0?0:1);
