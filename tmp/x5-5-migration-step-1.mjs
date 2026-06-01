import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// 1. Read env variables from .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Missing .env.local file");
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, "utf-8");
const env = {};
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

if (!secretKey) {
  console.error("Missing SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

async function main() {
  const targetSlugs = ["home-draft", "about", "projects", "contact"];

  console.log("=== PART A: FETCHING AND BACKING UP PAGES LAYOUTS ===");
  const { data: pages, error } = await supabase
    .from("pages")
    .select("id, slug, title, status, layout, updated_at")
    .in("slug", targetSlugs);

  if (error) {
    console.error("❌ Failed to fetch pages for backup:", error);
    process.exit(1);
  }

  if (!pages || pages.length !== 4) {
    console.error(`❌ Expected to find exactly 4 pages, found: ${pages ? pages.length : 0}`);
    if (pages) {
      console.log("Found slugs:", pages.map(p => p.slug));
    }
    process.exit(1);
  }

  // Write backup JSON
  const backupPath = path.resolve(process.cwd(), "tmp/x5-5-before-global-slots-backup.json");
  const backupDir = path.dirname(backupPath);
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  fs.writeFileSync(backupPath, JSON.stringify(pages, null, 2), "utf-8");
  console.log(`✅ Backup JSON written successfully to: ${backupPath}`);
  
  pages.forEach((page) => {
    const sectionCount = page.layout?.sections?.length ?? 0;
    console.log(`  - Page: "${page.title}" | Slug: "${page.slug}" | ID: ${page.id} | Sections: ${sectionCount}`);
  });

  console.log("\n=== PART B: CURRENT LAYOUTS INSPECTION ===");
  let inspectionFailed = false;

  pages.forEach((page) => {
    console.log(`\nInspecting page: "${page.slug}"...`);
    const sections = page.layout?.sections;
    if (!sections || sections.length < 3) {
      console.error(`  ❌ Error: Page "${page.slug}" has insufficient sections (count: ${sections ? sections.length : 0})`);
      inspectionFailed = true;
      return;
    }

    const firstSection = sections[0];
    const finalSection = sections[sections.length - 1];

    // Confirm first section is manual nav
    const hasNavWidget = firstSection.widgets?.some(w => w.type === "nav");
    if (hasNavWidget) {
      console.log("  ✅ First section contains a manual 'nav' widget");
    } else {
      console.error(`  ❌ Error: First section of "${page.slug}" does NOT contain a 'nav' widget! Type: ${firstSection.widgets?.[0]?.type}`);
      inspectionFailed = true;
    }

    // Confirm final section is manual footer
    // Clean footers usually have cta or richText from the basic footer pattern
    // basic footer pattern has widgets or a heading "החממה" + richText
    const isMutedBackground = finalSection.settings?.background === "muted";
    const hasFooterContent = finalSection.widgets?.some(w => w.type === "richText" || w.type === "text" || w.type === "heading");
    
    if (hasFooterContent) {
      console.log(`  ✅ Final section contains expected manual footer content widgets`);
    } else {
      console.error(`  ❌ Error: Final section of "${page.slug}" does NOT look like manual footer!`);
      inspectionFailed = true;
    }

    // Verify remaining body sections
    const bodySections = sections.slice(1, -1);
    console.log(`  Inspecting ${bodySections.length} body sections...`);
    
    bodySections.forEach((section, sIdx) => {
      const globalIdx = sIdx + 2;
      const layouts = section.layouts || {};
      const breakpoints = ["desktop", "tablet", "mobile"];

      breakpoints.forEach((bp) => {
        const placements = layouts[bp];
        if (!placements) {
          console.error(`    ❌ Section ${globalIdx} is missing breakpoint: ${bp}`);
          inspectionFailed = true;
          return;
        }

        placements.forEach((placement) => {
          // Check for raw RGL keys
          const forbiddenRGL = ["x", "y", "w", "h"];
          forbiddenRGL.forEach((key) => {
            if (key in placement) {
              console.error(`    ❌ Section ${globalIdx} contains forbidden RGL key "${key}" in placement for widget "${placement.widgetId}"!`);
              inspectionFailed = true;
            }
          });

          // Check canonical keys
          const requiredKeys = ["col", "row", "colSpan", "rowSpan", "widgetId"];
          requiredKeys.forEach((key) => {
            if (!(key in placement)) {
              console.error(`    ❌ Section ${globalIdx} is missing canonical key "${key}" in placement!`);
              inspectionFailed = true;
            }
          });
        });
      });
    });
  });

  if (inspectionFailed) {
    console.error("\n❌ Inspection failed! One or more pages have unexpected or malformed layout structures. Aborting migration.");
    process.exit(1);
  }

  console.log("\n✅ All pages inspected and passed structural layout sanity checks successfully!");
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
