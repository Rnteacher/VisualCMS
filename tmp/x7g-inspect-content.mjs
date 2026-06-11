import { createClient } from "@supabase/supabase-js";
import fs from "fs"; import path from "path";
const env={}; fs.readFileSync(path.resolve(process.cwd(),".env.local"),"utf-8").split("\n").forEach(l=>{l=l.trim();if(l&&!l.startsWith("#")){const p=l.split("=");env[p[0].trim()]=p.slice(1).join("=").trim();}});
const sb=createClient(env.NEXT_PUBLIC_SUPABASE_URL||"http://127.0.0.1:54321",env.SUPABASE_SECRET_KEY);
const ids={ "baseHeader 0b73989b":"0b73989b-ebbf-4e9d-b6ef-6939f80271af","candHeader 7154728c":"7154728c-7e20-4e57-8dbf-df673b19ddae","baseFooter 30154f99":"30154f99-41b3-46ff-8765-ad1515e20c2d","candFooter fa4305dd":"fa4305dd-9fea-4e6f-96d4-1be0f45888a5","scratchHdr ed01da09":"ed01da09-27e9-438b-991b-140533be60b1","scratchFtr b04aa9ed":"b04aa9ed-1bc4-49cb-b214-664deeffbb78"};
const { data } = await sb.from("reusable_components").select("id,name,layout_json").in("id",Object.values(ids));
const m=new Map(data.map(d=>[d.id,d]));
// extract all string leaf values from widgets props
function texts(layout){const out=[];const walk=(o)=>{if(o==null)return;if(typeof o==="string"){const s=o.trim();if(s&&!/^https?:|^[#/]|^\d+$/.test(s)&&/[֐-׿ a-zA-Z]/.test(s)&&s.length<60)out.push(s);return;}if(Array.isArray(o)){o.forEach(walk);return;}if(typeof o==="object")Object.values(o).forEach(walk);};walk(layout);return [...new Set(out)];}
for(const [label,id] of Object.entries(ids)){const c=m.get(id);console.log(`\n=== ${label} :: ${c?.name}`);console.log(texts(c?.layout_json).slice(0,12).join(" | "));}
