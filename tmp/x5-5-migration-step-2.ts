import { createClient } from "@supabase/supabase-js";
import {
  createReusableComponent,
  publishReusableComponent,
} from "../src/lib/cms/reusable-components";
import {
  createSiteLayoutAssignment,
  listSiteLayoutAssignments,
} from "../src/lib/cms/site-layout-assignments";
import { validateReusableComponentLayoutJson } from "../src/lib/content-engine/reusable-component-helpers";
import fs from "fs";
import path from "path";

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
  console.log("=== STARTING MIGRATION STEP 2: COMPONENTS & ASSIGNMENTS ===");

  // 1. Check for existing active scope=all assignments
  console.log("\n1. Checking for existing active scope=all assignments...");
  const listResult = await listSiteLayoutAssignments({
    siteSlug: SITE_SLUG,
    includeInactive: false,
  });

  if (!listResult.ok) {
    console.error("❌ Failed to list assignments:", listResult.error);
    process.exit(1);
  }

  const existingAllAssignments = listResult.assignments.filter(a => a.scope === "all");
  if (existingAllAssignments.length > 0) {
    console.error("❌ Aborting: Existing active scope=all assignments found!");
    existingAllAssignments.forEach((a) => {
      console.log(`  - Slot: ${a.slot} | ID: ${a.id} | Component ID: ${a.componentId}`);
    });
    process.exit(1);
  }
  console.log("  ✅ No existing active scope=all assignments found.");

  // 2. Prepare layout arrays based on home-draft nav/footer
  console.log("\n2. Fetching home-draft baseline nav/footer structures...");
  const { data: page, error } = await supabase
    .from("pages")
    .select("layout")
    .eq("slug", "home-draft")
    .single();

  if (error) {
    console.error("❌ Failed to fetch home-draft layout:", error);
    process.exit(1);
  }

  const sections = page.layout.sections;
  const baselineNavSection = sections[0];
  const baselineFooterSection = sections[sections.length - 1];

  // 3. Define and Validate Header Layout
  console.log("\n3. Constructing and validating global Header layout...");
  const headerSection = {
    ...baselineNavSection,
    id: "global-header-section-1",
    widgets: [
      {
        ...baselineNavSection.widgets[0],
        id: "global-header-nav-1",
        props: {
          ...baselineNavSection.widgets[0].props,
          links: [
            { href: "/preview/home-draft", label: "בית" },
            { href: "/preview/about", label: "מי אנחנו" },
            { href: "/preview/projects", label: "פרויקטים" },
            { href: "/preview/contact", label: "צרו קשר" },
          ]
        }
      }
    ],
    layouts: {
      mobile: [
        { col: 1, row: 1, colSpan: 4, rowSpan: 3, widgetId: "global-header-nav-1" }
      ],
      tablet: [
        { col: 1, row: 1, colSpan: 8, rowSpan: 2, widgetId: "global-header-nav-1" }
      ],
      desktop: [
        { col: 1, row: 1, colSpan: 12, rowSpan: 2, widgetId: "global-header-nav-1" }
      ]
    }
  };

  const headerLayoutJson = [headerSection];
  const headerValidation = validateReusableComponentLayoutJson(headerLayoutJson);
  if (!headerValidation.ok) {
    console.error("❌ Header layout validation failed:", headerValidation.errors);
    process.exit(1);
  }
  console.log("  ✅ Global Header layout is structurally VALID.");

  // 4. Define and Validate Footer Layout
  console.log("\n4. Constructing and validating global Footer layout...");
  
  // Clean, preview-aligned footer links inside HTML
  const footerHtml = `<p>תיכון יוטוגוגי בהוד השרון — מרחב ללמידה, יצירה ובעלות.</p><p><a href="mailto:info@chamama.org">info@chamama.org</a> &nbsp;·&nbsp; <a href="tel:0978845490">09-7884549</a></p><p><a href="/preview/home-draft">בית</a> &nbsp;·&nbsp; <a href="/preview/about">מי אנחנו</a> &nbsp;·&nbsp; <a href="/preview/projects">פרויקטים</a> &nbsp;·&nbsp; <a href="/preview/contact">צרו קשר</a></p>`;

  const footerSection = {
    ...baselineFooterSection,
    id: "global-footer-section-1",
    widgets: [
      {
        ...baselineFooterSection.widgets[0],
        id: "global-footer-heading-1"
      },
      {
        ...baselineFooterSection.widgets[1],
        id: "global-footer-text-1",
        props: {
          html: footerHtml
        }
      }
    ],
    layouts: {
      mobile: [
        { col: 1, row: 1, colSpan: 4, rowSpan: 2, widgetId: "global-footer-heading-1" },
        { col: 1, row: 3, colSpan: 4, rowSpan: 5, widgetId: "global-footer-text-1" }
      ],
      tablet: [
        { col: 1, row: 1, colSpan: 8, rowSpan: 2, widgetId: "global-footer-heading-1" },
        { col: 1, row: 3, colSpan: 8, rowSpan: 5, widgetId: "global-footer-text-1" }
      ],
      desktop: [
        { col: 1, row: 1, colSpan: 10, rowSpan: 2, widgetId: "global-footer-heading-1" },
        { col: 1, row: 3, colSpan: 10, rowSpan: 5, widgetId: "global-footer-text-1" }
      ]
    }
  };

  const footerLayoutJson = [footerSection];
  const footerValidation = validateReusableComponentLayoutJson(footerLayoutJson);
  if (!footerValidation.ok) {
    console.error("❌ Footer layout validation failed:", footerValidation.errors);
    process.exit(1);
  }
  console.log("  ✅ Global Footer layout is structurally VALID.");

  // 5. Create and Publish Reusable Components
  console.log("\n5. Creating and publishing Header component in DB...");
  const headerCreateResult = await createReusableComponent({
    siteSlug: SITE_SLUG,
    name: "Header — החממה — Global",
    category: "header",
    layout: headerLayoutJson,
    description: "כותרת עליונה גלובלית לכלל האתר החממה המכילה את סרגל הניווט הפעיל.",
  });

  if (!headerCreateResult.ok) {
    console.error("❌ Failed to create Header component:", headerCreateResult.error);
    process.exit(1);
  }

  const headerComponentId = headerCreateResult.component.id;
  const headerPublishResult = await publishReusableComponent({
    siteSlug: SITE_SLUG,
    componentId: headerComponentId,
  });

  if (!headerPublishResult.ok) {
    console.error("❌ Failed to publish Header component:", headerPublishResult.error);
    process.exit(1);
  }
  console.log(`  ✅ Published Header Component ID: ${headerComponentId}`);

  console.log("\nCreating and publishing Footer component in DB...");
  const footerCreateResult = await createReusableComponent({
    siteSlug: SITE_SLUG,
    name: "Footer — החממה — Global",
    category: "footer",
    layout: footerLayoutJson,
    description: "כותרת תחתונה גלובלית לכלל האתר החממה המכילה מפת אתר ופרטי יצירת קשר.",
  });

  if (!footerCreateResult.ok) {
    console.error("❌ Failed to create Footer component:", footerCreateResult.error);
    process.exit(1);
  }

  const footerComponentId = footerCreateResult.component.id;
  const footerPublishResult = await publishReusableComponent({
    siteSlug: SITE_SLUG,
    componentId: footerComponentId,
  });

  if (!footerPublishResult.ok) {
    console.error("❌ Failed to publish Footer component:", footerPublishResult.error);
    process.exit(1);
  }
  console.log(`  ✅ Published Footer Component ID: ${footerComponentId}`);

  // 6. Create Active scope=all Assignments
  console.log("\n6. Creating active all-scoped layout assignments (priority=100)...");
  
  const headerAssignmentResult = await createSiteLayoutAssignment({
    siteSlug: SITE_SLUG,
    slot: "header",
    componentId: headerComponentId,
    scope: "all",
    priority: 100,
  });

  if (!headerAssignmentResult.ok) {
    console.error("❌ Failed to create Header assignment:", headerAssignmentResult.error);
    process.exit(1);
  }
  console.log(`  ✅ Created active scope=all Header assignment ID: ${headerAssignmentResult.assignment.id}`);

  const footerAssignmentResult = await createSiteLayoutAssignment({
    siteSlug: SITE_SLUG,
    slot: "footer",
    componentId: footerComponentId,
    scope: "all",
    priority: 100,
  });

  if (!footerAssignmentResult.ok) {
    console.error("❌ Failed to create Footer assignment:", footerAssignmentResult.error);
    process.exit(1);
  }
  console.log(`  ✅ Created active scope=all Footer assignment ID: ${footerAssignmentResult.assignment.id}`);

  console.log("\n✅ Step 2 complete: Global components and active assignments created successfully!");
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
