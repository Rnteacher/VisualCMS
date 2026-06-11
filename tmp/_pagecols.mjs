import { createClient } from "@supabase/supabase-js";
import fs from "fs"; import path from "path";
const env={}; fs.readFileSync(path.resolve(process.cwd(),".env.local"),"utf-8").split("\n").forEach(l=>{l=l.trim();if(l&&!l.startsWith("#")){const p=l.split("=");env[p[0].trim()]=p.slice(1).join("=").trim();}});
const sb=createClient(env.NEXT_PUBLIC_SUPABASE_URL||"http://127.0.0.1:54321",env.SUPABASE_SECRET_KEY);
const { data } = await sb.from("pages").select("*").eq("slug","component-instance-scratch").maybeSingle();
console.log("pages columns:", Object.keys(data||{}).join(", "));
console.log("status value:", data?.status, "| site_id:", data?.site_id);
const { data: rc } = await sb.from("reusable_components").select("*").limit(1).maybeSingle();
console.log("reusable_components columns:", Object.keys(rc||{}).join(", "));
