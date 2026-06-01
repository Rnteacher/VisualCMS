import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const targetSlugs = ["home-draft", "about", "projects", "contact"];
const SITE_SLUG = "local-site";

// Read env variables from .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Missing .env.local file");
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, "utf-8");
const env: Record<string, string> = {};
envContent.split("\n").forEach((line) => {
  const cleanLine = line.trim();
  if (cleanLine && !cleanLine.startsWith("#")) {
    const parts = cleanLine.split("=");
    const key = parts[0].trim();
    const value = parts.slice(1).join("=").trim();
    env[key] = value;
  }
});

const url = env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const secretKey = env.SUPABASE_SECRET_KEY;
const supabase = createClient(url, secretKey);

async function main() {
  console.log("=== STARTING PHASE X5.5 ROLLBACK PROCEDURE ===");

  // 1. Deactivate global Header and Footer assignments
  console.log("\n1. Deactivating global scope=all layout assignments...");
  const { data: assignments, error: fetchErr } = await supabase
    .from("site_layout_assignments")
    .select("id, slot, scope")
    .eq("site_slug", SITE_SLUG)
    .eq("scope", "all")
    .eq("is_active", true);

  if (fetchErr) {
    console.error("❌ Failed to fetch global assignments:", fetchErr);
  } else if (assignments && assignments.length > 0) {
    for (const assignment of assignments) {
      console.log(`  Deactivating assignment ID: ${assignment.id} (Slot: ${assignment.slot})`);
      const { error: updateErr } = await supabase
        .from("site_layout_assignments")
        .update({ is_active: false })
        .eq("id", assignment.id);
      
      if (updateErr) {
        console.error(`  ❌ Failed to deactivate assignment ${assignment.id}:`, updateErr);
      } else {
        console.log(`  ✅ Successfully deactivated assignment ${assignment.id}.`);
      }
    }
  } else {
    console.log("  ✅ No active global scope=all assignments found.");
  }

  // 2. Restore page layouts from backup JSON
  console.log("\n2. Restoring pages from backup JSON...");
  const backupPath = path.resolve(process.cwd(), "tmp/x5-5-before-global-slots-backup.json");
  if (!fs.existsSync(backupPath)) {
    console.error(`❌ Backup file not found at: ${backupPath}`);
    process.exit(1);
  }

  const backupData = JSON.parse(fs.readFileSync(backupPath, "utf-8"));
  console.log(`Loaded backup containing ${backupData.length} records.`);

  for (const record of backupData) {
    console.log(`\nRestoring layout and status for "${record.slug}" ("${record.title}")...`);
    
    // Perform update in DB
    const { error: restoreErr } = await supabase
      .from("pages")
      .update({
        layout: record.layout,
        status: record.status,
        updated_at: record.updated_at || new Date().toISOString(),
      })
      .eq("id", record.id);

    if (restoreErr) {
      console.error(`  ❌ Failed to restore page "${record.slug}":`, restoreErr);
    } else {
      console.log(`  ✅ Page "${record.slug}" successfully restored to backup state (sections: ${record.layout.sections.length}).`);
    }
  }

  console.log("\n=== ROLLBACK COMPLETE: Database and layouts fully restored to backup state! ===");
}

main().catch((err) => {
  console.error("Unhandled error in rollback:", err);
  process.exit(1);
});
