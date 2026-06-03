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
  const slug = "x8d-widget-style-qa";
  console.log(`Setting up scratch page with slug: ${slug}...`);

  // Delete existing scratch page if it exists
  const { error: deleteError } = await supabase
    .from("pages")
    .delete()
    .eq("slug", slug);

  if (deleteError) {
    console.error("Error deleting old scratch page:", deleteError);
  }

  // Get local site ID
  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", "local-site")
    .single();

  if (siteError || !site) {
    console.error("Error fetching local-site site:", siteError);
    process.exit(1);
  }

  const headingId = "widget-heading-1";
  const textId = "widget-text-1";
  const buttonId = "widget-button-1";
  const imageId = "widget-image-1";
  const cardsId = "widget-cards-1";

  const widgets = [
    {
      id: headingId,
      type: "heading",
      props: {
        heading: "בדיקת עיצוב ווידג'טים - כותרת",
        level: 2
      }
    },
    {
      id: textId,
      type: "text",
      props: {
        text: "זהו ווידג'ט טקסט פשוט בעמוד הבדיקה. אנו נחיל עליו עיגול פינות, מרווחים, צבעים וצלליות כדי לוודא שאינו נפגם בעורך ומתרנדר בהצלחה בתצוגה המקדימה הציבורית."
      }
    },
    {
      id: buttonId,
      type: "button",
      props: {
        label: "לחצן פעולה",
        href: "#test"
      }
    },
    {
      id: imageId,
      type: "image",
      props: {
        src: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800",
        alt: "תמונה לדוגמה"
      }
    },
    {
      id: cardsId,
      type: "cards",
      props: {
        columns: 2,
        items: [
          { title: "כרטיס א", text: "תוכן כרטיס א", linkLabel: "קרא עוד", href: "#1" },
          { title: "כרטיס ב", text: "תוכן כרטיס ב", linkLabel: "קרא עוד", href: "#2" }
        ]
      }
    }
  ];

  const desktopPlacements = [
    { widgetId: headingId, col: 1, row: 1, colSpan: 12, rowSpan: 1 },
    { widgetId: textId, col: 1, row: 2, colSpan: 8, rowSpan: 2 },
    { widgetId: buttonId, col: 9, row: 2, colSpan: 4, rowSpan: 1 },
    { widgetId: imageId, col: 1, row: 4, colSpan: 6, rowSpan: 4 },
    { widgetId: cardsId, col: 7, row: 4, colSpan: 6, rowSpan: 4 }
  ];

  const tabletPlacements = desktopPlacements;
  const mobilePlacements = [
    { widgetId: headingId, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
    { widgetId: textId, col: 1, row: 2, colSpan: 4, rowSpan: 2 },
    { widgetId: buttonId, col: 1, row: 4, colSpan: 4, rowSpan: 1 },
    { widgetId: imageId, col: 1, row: 5, colSpan: 4, rowSpan: 3 },
    { widgetId: cardsId, col: 1, row: 8, colSpan: 4, rowSpan: 4 }
  ];

  const layout = {
    version: 1,
    sections: [
      {
        id: "section-qa-1",
        type: "gridSection",
        settings: {
          maxWidth: "normal",
          background: "default",
          paddingY: "md",
          paddingX: "md"
        },
        layouts: {
          desktop: desktopPlacements,
          tablet: tabletPlacements,
          mobile: mobilePlacements
        },
        widgets: widgets
      }
    ]
  };

  const { data: newPage, error: insertError } = await supabase
    .from("pages")
    .insert({
      site_id: site.id,
      title: "X8D Widget Style QA",
      slug: slug,
      status: "published",
      page_kind: "standard",
      layout: layout,
      settings: {},
      description: "עמוד בדיקת עיצוב ווידג'טים שלב X8D-QA",
      seo_title: "X8D Widget Style QA",
      seo_description: "עמוד בדיקת עיצוב ווידג'טים שלב X8D-QA",
      published_at: new Date().toISOString()
    })
    .select("id")
    .single();

  if (insertError || !newPage) {
    console.error("Error creating scratch page:", insertError);
    process.exit(1);
  }

  console.log(`✓ Scratch page successfully created! ID: ${newPage.id}`);
}

main().catch(console.error);
