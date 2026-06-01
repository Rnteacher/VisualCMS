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
  const { data: page, error } = await supabase
    .from("pages")
    .select("layout")
    .eq("slug", "home-draft")
    .single();

  if (error) {
    console.error("Error fetching page:", error);
    process.exit(1);
  }

  const sections = page.layout.sections;
  const navSection = sections[0];
  const footerSection = sections[sections.length - 1];

  console.log("=== NAV SECTION DETAILS ===");
  console.log(JSON.stringify(navSection, null, 2));

  console.log("\n=== FOOTER SECTION DETAILS ===");
  console.log(JSON.stringify(footerSection, null, 2));
}

main().catch(console.error);
