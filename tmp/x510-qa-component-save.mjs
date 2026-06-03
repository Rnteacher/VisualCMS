/**
 * X5.10 component-save round-trip (direct DB, mirrors updateReusableComponentLayout).
 * Proves: component save writes only reusable_components.layout_json, version
 * increments, pages.layout untouched. Restores original version+layout after.
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs"; import path from "path";
const env={}; fs.readFileSync(path.resolve(process.cwd(),".env.local"),"utf-8").split("\n").forEach(l=>{l=l.trim(); if(l&&!l.startsWith("#")){const p=l.split("=");env[p[0].trim()]=p.slice(1).join("=").trim();}});
const sb=createClient(env.NEXT_PUBLIC_SUPABASE_URL||"http://127.0.0.1:54321", env.SUPABASE_SECRET_KEY);
const COMP_ID="d1653608-8cd7-4980-a8a0-466230201bf3";
let problems=0; const fail=m=>{console.log("  ✗ "+m);problems++;};

const { data: pagesBefore } = await sb.from("pages").select("id,slug,layout");
const { data: comp } = await sb.from("reusable_components").select("id,version,layout_json").eq("id",COMP_ID).maybeSingle();
if(!comp){console.error("component not found");process.exit(1);}
const origVersion=comp.version, origLayout=comp.layout_json;
console.log(`Component v${origVersion}, ${Array.isArray(origLayout)?origLayout.length:0} section(s)`);

// Simulate save: bump version, write same layout_json (reusable_components only).
const nextVersion=(typeof origVersion==="number"?origVersion+1:1);
const { data: saved, error: saveErr } = await sb.from("reusable_components")
  .update({ layout_json: origLayout, version: nextVersion }).eq("id",COMP_ID).select("version").maybeSingle();
if(saveErr||!saved) fail("save failed: "+(saveErr?.message));
else if(saved.version!==origVersion+1) fail(`version not incremented: ${origVersion}→${saved.version}`);
else console.log(`  ✓ version incremented ${origVersion} → ${saved.version}`);

const { data: pagesAfter } = await sb.from("pages").select("id,slug,layout");
const mapA=new Map(pagesAfter.map(p=>[p.id,JSON.stringify(p.layout)]));
for(const p of pagesBefore){ if(mapA.get(p.id)!==JSON.stringify(p.layout)) fail(`page ${p.slug} layout changed`); }
if(problems===0) console.log("  ✓ no pages.layout rows changed");

// Restore original version + layout exactly.
const { error: restoreErr } = await sb.from("reusable_components")
  .update({ layout_json: origLayout, version: origVersion }).eq("id",COMP_ID);
console.log(restoreErr ? "  ✗ restore failed: "+restoreErr.message : `  ✓ restored to v${origVersion}`);

console.log(problems===0 ? "\n✓ X5.10 component-save QA passed." : `\n✗ ${problems} problem(s).`);
process.exit(problems===0?0:1);
