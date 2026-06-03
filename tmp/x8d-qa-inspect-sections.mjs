import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// Read env variables from .env.local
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

const supabase = createClient(url, secretKey);

async function main() {
  const { data: pages, error } = await supabase
    .from("pages")
    .select("id, slug, title, layout");

  if (error) {
    console.error("Error fetching pages:", error);
    process.exit(1);
  }

  console.log("=== CMS PAGE SECTION COUNTS ===");
  pages.forEach((page) => {
    const sections = page.layout?.sections || [];
    console.log(`- Slug: ${page.slug.padEnd(30)} | Title: ${page.title.padEnd(30)} | Sections: ${sections.length}`);
  });
}

main().catch(console.error);
