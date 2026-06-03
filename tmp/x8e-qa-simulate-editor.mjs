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

// Import styling helpers
import { getWidgetStyleClassName, getWidgetInlineStyle } from "../src/lib/grid-cms/widget-style.js";
import { normalizeGridPageLayout } from "../src/lib/grid-cms/validate.js";
import { updateWidgetStyle } from "../src/lib/grid-cms/editor-utils.js";

async function main() {
  const slug = "x8d-widget-style-qa";
  console.log("Fetching current scratch page...");

  const { data: page, error: fetchError } = await supabase
    .from("pages")
    .select("*")
    .eq("slug", slug)
    .single();

  if (fetchError || !page) {
    console.error("Error fetching scratch page:", fetchError);
    process.exit(1);
  }

  let layout = page.layout;
  const headingId = "widget-heading-1";
  const textId = "widget-text-1";
  const buttonId = "widget-button-1";
  const cardsId = "widget-cards-1";

  console.log("Simulating typography style updates from visual editor...");

  // 1. Heading style: spacing/shadow/alignment from X8D + typography: fontToken=heading, size=3xl, weight=bold, lineHeight=tight
  const headingStyle = {
    spacing: { padding: "md" },
    shadow: "sm",
    alignment: { horizontal: "center" },
    typography: {
      textAlign: "center",
      fontToken: "heading",
      size: "3xl",
      weight: "bold",
      lineHeight: "tight"
    }
  };
  layout = updateWidgetStyle(layout, headingId, headingStyle);

  // 2. Text style: textColor/radius/bgColor from X8D + typography: fontToken=body, size=base, weight=normal, lineHeight=relaxed
  const textStyle = {
    color: { textToken: "text" },
    background: { colorToken: "surface" },
    border: { radius: "md" },
    typography: {
      fontToken: "body",
      size: "base",
      weight: "normal",
      lineHeight: "relaxed"
    }
  };
  layout = updateWidgetStyle(layout, textId, textStyle);

  // 3. Button style: margin/padding/radius from X8D + typography: fontToken=body, size=sm, weight=semibold, lineHeight=normal
  const buttonStyle = {
    spacing: { padding: "sm", margin: "md" },
    border: { radius: "full" },
    color: { textToken: "secondary" },
    typography: {
      fontToken: "body",
      size: "sm",
      weight: "semibold",
      lineHeight: "normal"
    }
  };
  layout = updateWidgetStyle(layout, buttonId, buttonStyle);

  // 4. Cards style: typography fontToken=body, size=base, weight=normal, lineHeight=relaxed
  const cardsStyle = {
    typography: {
      fontToken: "body",
      size: "base",
      weight: "normal",
      lineHeight: "relaxed"
    }
  };
  layout = updateWidgetStyle(layout, cardsId, cardsStyle);

  console.log("Validating and normalizing the updated typography layout...");
  const normalizedLayout = normalizeGridPageLayout(layout);

  // Assertions on structural state
  const normalizedHeading = normalizedLayout.sections[0].widgets.find(w => w.id === headingId);
  const normalizedText = normalizedLayout.sections[0].widgets.find(w => w.id === textId);
  const normalizedButton = normalizedLayout.sections[0].widgets.find(w => w.id === buttonId);
  const normalizedCards = normalizedLayout.sections[0].widgets.find(w => w.id === cardsId);

  console.log("Checking structure of typography properties...");
  if (!normalizedHeading.style?.typography) throw new Error("Heading typography style should exist");
  if (normalizedHeading.props.style) throw new Error("Style should not leak into widget props");

  console.log("Checking token values in stored styles...");
  if (normalizedHeading.style.typography?.fontToken !== "heading") throw new Error("Invalid fontToken value");
  if (normalizedHeading.style.typography?.size !== "3xl") throw new Error("Invalid fontSize value");
  if (normalizedHeading.style.typography?.weight !== "bold") throw new Error("Invalid fontWeight value");
  if (normalizedHeading.style.typography?.lineHeight !== "tight") throw new Error("Invalid lineHeight value");

  console.log("Testing CSS Class Name Mapping for Typography...");
  const headingClasses = getWidgetStyleClassName(normalizedHeading.style);
  console.log("  Heading Classes:", headingClasses);
  if (!headingClasses.includes("text-3xl") || !headingClasses.includes("font-bold") || !headingClasses.includes("leading-tight")) {
    throw new Error(`Heading classes mismatch: ${headingClasses}`);
  }

  const textClasses = getWidgetStyleClassName(normalizedText.style);
  console.log("  Text Classes:", textClasses);
  if (!textClasses.includes("text-base") || !textClasses.includes("font-normal") || !textClasses.includes("leading-relaxed")) {
    throw new Error(`Text classes mismatch: ${textClasses}`);
  }

  const buttonClasses = getWidgetStyleClassName(normalizedButton.style);
  console.log("  Button Classes:", buttonClasses);
  if (!buttonClasses.includes("text-sm") || !buttonClasses.includes("font-semibold") || !buttonClasses.includes("leading-normal")) {
    throw new Error(`Button classes mismatch: ${buttonClasses}`);
  }

  console.log("Testing CSS Inline Style Mapping for Typography...");
  const headingInline = getWidgetInlineStyle(normalizedHeading.style);
  console.log("  Heading Inline:", JSON.stringify(headingInline));
  if (headingInline.fontFamily !== "var(--cms-font-heading, inherit)") {
    throw new Error(`Heading inline style mismatch: ${JSON.stringify(headingInline)}`);
  }

  const textInline = getWidgetInlineStyle(normalizedText.style);
  console.log("  Text Inline:", JSON.stringify(textInline));
  if (textInline.fontFamily !== "var(--cms-font-body, inherit)") {
    throw new Error(`Text inline style mismatch: ${JSON.stringify(textInline)}`);
  }

  console.log("Saving updated typography layout draft to database...");
  const { error: updateError } = await supabase
    .from("pages")
    .update({
      layout: normalizedLayout,
      status: "draft"
    })
    .eq("id", page.id);

  if (updateError) {
    console.error("Error saving layout draft:", updateError);
    process.exit(1);
  }

  console.log("Publishing scratch page with typography...");
  const { error: publishError } = await supabase
    .from("pages")
    .update({
      status: "published",
      published_at: new Date().toISOString()
    })
    .eq("id", page.id);

  if (publishError) {
    console.error("Error publishing page:", publishError);
    process.exit(1);
  }

  console.log("✓ All Visual Editor typography persistence & renderer resolutions passed programmatic QA successfully!");
}

main().catch((err) => {
  console.error("QA Test Failure:", err.message);
  process.exit(1);
});
