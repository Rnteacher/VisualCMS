import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import React from "react";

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
  const imageId = "widget-image-1";

  console.log("Simulating style updates from visual editor...");

  // 1. Heading style: padding=md, shadow=sm, horizontal=center, textAlign=center
  const headingStyle = {
    spacing: { padding: "md" },
    shadow: "sm",
    alignment: { horizontal: "center" },
    typography: { textAlign: "center" }
  };
  layout = updateWidgetStyle(layout, headingId, headingStyle);

  // 2. Text style: textColor=text, background=surface, radius=md
  const textStyle = {
    color: { textToken: "text" },
    background: { colorToken: "surface" },
    border: { radius: "md" }
  };
  layout = updateWidgetStyle(layout, textId, textStyle);

  // 3. Button style: padding=sm, margin=md, radius=full, textColor=secondary
  const buttonStyle = {
    spacing: { padding: "sm", margin: "md" },
    border: { radius: "full" },
    color: { textToken: "secondary" }
  };
  layout = updateWidgetStyle(layout, buttonId, buttonStyle);

  // 4. Image style: padding=xs, shadow=lg, radius=lg, horizontal=stretch
  const imageStyle = {
    spacing: { padding: "xs" },
    shadow: "lg",
    border: { radius: "lg" },
    alignment: { horizontal: "stretch" }
  };
  layout = updateWidgetStyle(layout, imageId, imageStyle);

  // 5. Test empty/cleared widget style normalization
  const cardsId = "widget-cards-1";
  const emptyStyle = undefined;
  layout = updateWidgetStyle(layout, cardsId, emptyStyle);

  console.log("Validating and normalizing the updated layout...");
  const normalizedLayout = normalizeGridPageLayout(layout);

  // Assertions on structural state
  const normalizedHeading = normalizedLayout.sections[0].widgets.find(w => w.id === headingId);
  const normalizedText = normalizedLayout.sections[0].widgets.find(w => w.id === textId);
  const normalizedButton = normalizedLayout.sections[0].widgets.find(w => w.id === buttonId);
  const normalizedImage = normalizedLayout.sections[0].widgets.find(w => w.id === imageId);
  const normalizedCards = normalizedLayout.sections[0].widgets.find(w => w.id === cardsId);

  console.log("Checking structure of style properties...");
  if (!normalizedHeading.style) throw new Error("Heading style should exist");
  if (normalizedHeading.props.style) throw new Error("Style should not leak into widget props");
  if (normalizedCards.style !== undefined) throw new Error("Cards style should be undefined/cleared");

  console.log("Checking token values in stored styles...");
  if (normalizedHeading.style.spacing?.padding !== "md") throw new Error("Invalid spacing.padding token value");
  if (normalizedHeading.style.shadow !== "sm") throw new Error("Invalid shadow token value");

  console.log("Testing CSS Class Name Mapping...");
  const headingClasses = getWidgetStyleClassName(normalizedHeading.style);
  console.log("  Heading Classes:", headingClasses);
  if (headingClasses !== "p-4 shadow-sm mx-auto w-fit text-center") {
    throw new Error(`Heading classes mismatch: ${headingClasses}`);
  }

  const imageClasses = getWidgetStyleClassName(normalizedImage.style);
  console.log("  Image Classes:", imageClasses);
  if (imageClasses !== "p-1 rounded-lg shadow-lg w-full") {
    throw new Error(`Image classes mismatch: ${imageClasses}`);
  }

  console.log("Testing CSS Inline Style Mapping...");
  const textInline = getWidgetInlineStyle(normalizedText.style);
  console.log("  Text Inline Styles:", JSON.stringify(textInline));
  if (textInline.backgroundColor !== "var(--cms-color-surface)" || textInline.color !== "var(--cms-color-text)") {
    throw new Error(`Text inline style mismatch: ${JSON.stringify(textInline)}`);
  }

  console.log("Saving updated layout draft to database...");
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

  console.log("Publishing scratch page...");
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

  console.log("✓ All Visual Editor style persistence & renderer resolutions passed programmatic QA successfully!");
}

main().catch((err) => {
  console.error("QA Test Failure:", err.message);
  process.exit(1);
});
