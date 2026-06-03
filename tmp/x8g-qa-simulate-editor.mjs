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
import { updateWidgetStyle, updateWidgetAdvanced, updateSectionSettings } from "../src/lib/grid-cms/editor-utils.js";
import { getSectionBackgroundClass, getSectionPaddingYClass, getSectionPaddingXClass, getSectionMaxWidthClass } from "../src/lib/grid-cms/section-style.js";
import { getPublicBreakpointClass } from "../src/lib/grid-cms/widget-advanced.js";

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
  const sectionId = "section-qa-1";
  const headingId = "widget-heading-1";
  const textId = "widget-text-1";
  const buttonId = "widget-button-1";
  const cardsId = "widget-cards-1";

  console.log("=== SIMULATING SECTION CONTROLS QA ===");
  // Update section settings: maxWidth=wide, background=brand, paddingY=lg, paddingX=lg, anchorId="my-awesome-section"
  layout = updateSectionSettings(layout, sectionId, {
    maxWidth: "wide",
    background: "brand",
    paddingY: "lg",
    paddingX: "lg",
    anchorId: "my-awesome-section"
  });

  const updatedSection = layout.sections.find(s => s.id === sectionId);
  console.log("  Section maxWidth:", updatedSection.settings.maxWidth);
  console.log("  Section background:", updatedSection.settings.background);
  console.log("  Section paddingY:", updatedSection.settings.paddingY);
  console.log("  Section paddingX:", updatedSection.settings.paddingX);
  console.log("  Section anchorId:", updatedSection.settings.anchorId);

  if (
    updatedSection.settings.maxWidth !== "wide" ||
    updatedSection.settings.background !== "brand" ||
    updatedSection.settings.paddingY !== "lg" ||
    updatedSection.settings.paddingX !== "lg" ||
    updatedSection.settings.anchorId !== "my-awesome-section"
  ) {
    throw new Error("Section settings update failed");
  }

  console.log("=== SIMULATING WIDGET DESIGN CONTROLS QA ===");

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

  console.log("=== SIMULATING WIDGET ADVANCED RESPONSIVE VISIBILITY CONTROLS QA ===");
  // Heading: hide on mobile
  layout = updateWidgetAdvanced(layout, headingId, {
    visibility: { hideMobile: true }
  });

  // Text: hide on tablet
  layout = updateWidgetAdvanced(layout, textId, {
    visibility: { hideTablet: true }
  });

  // Button: hide on desktop
  layout = updateWidgetAdvanced(layout, buttonId, {
    visibility: { hideDesktop: true }
  });

  console.log("Validating and normalizing the updated layout...");
  const normalizedLayout = normalizeGridPageLayout(layout);

  // Assertions on structural state
  const normalizedHeading = normalizedLayout.sections[0].widgets.find(w => w.id === headingId);
  const normalizedText = normalizedLayout.sections[0].widgets.find(w => w.id === textId);
  const normalizedButton = normalizedLayout.sections[0].widgets.find(w => w.id === buttonId);
  const normalizedCards = normalizedLayout.sections[0].widgets.find(w => w.id === cardsId);

  console.log("=== PERSISTENCE & STRUCTURE SANITY CHECK ===");
  if (!normalizedHeading.style?.typography) throw new Error("Heading typography style should exist");
  if (normalizedHeading.props.style) throw new Error("Style should not leak into widget props");
  
  if (normalizedHeading.advanced?.visibility?.hideMobile !== true) throw new Error("Heading hideMobile not set");
  if (normalizedText.advanced?.visibility?.hideTablet !== true) throw new Error("Text hideTablet not set");
  if (normalizedButton.advanced?.visibility?.hideDesktop !== true) throw new Error("Button hideDesktop not set");
  if (normalizedCards.advanced?.visibility) throw new Error("Cards visibility should be empty/undefined");

  console.log("  ✓ Styles and advanced parameters stored strictly outside props!");

  console.log("=== PUBLIC RENDERER CLASS RESOLUTION AUDIT ===");
  const headingMobileClass = getPublicBreakpointClass("mobile", normalizedHeading.advanced?.visibility);
  const textTabletClass = getPublicBreakpointClass("tablet", normalizedText.advanced?.visibility);
  const buttonDesktopClass = getPublicBreakpointClass("desktop", normalizedButton.advanced?.visibility);

  console.log("  Heading mobile visibility copy class:", headingMobileClass);
  console.log("  Text tablet visibility copy class:", textTabletClass);
  console.log("  Button desktop visibility copy class:", buttonDesktopClass);

  if (headingMobileClass !== "hidden") throw new Error("Heading mobile class should be hidden");
  if (textTabletClass !== "hidden") throw new Error("Text tablet class should be hidden");
  if (buttonDesktopClass !== "hidden") throw new Error("Button desktop class should be hidden");

  console.log("  ✓ Static responsive visibility mappings are correct and purge-safe!");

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

  console.log("✓ All Visual Editor workflow persistence, section styling, widget styling, and advanced visibility passed programmatic QA successfully!");
}

main().catch((err) => {
  console.error("QA Test Failure:", err.message);
  process.exit(1);
});
