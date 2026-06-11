/**
 * X7O-B Testimonial widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/testimonial.assertions.ts
 */

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { collectMediaAssetIds } from "./media-asset-ids";
import { getDesignUnitProfile } from "./design-unit-profiles";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import {
  TESTIMONIAL_ALIGNS,
  TESTIMONIAL_VARIANTS,
  normalizeTestimonialProps,
  safeTestimonialUrl,
  setTestimonialField,
} from "./testimonial-utils";
import { TestimonialWidget } from "./renderer/widgets/TestimonialWidget";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, TestimonialWidgetProps, WidgetType } from "./schema";

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

console.log("testimonial assertions (X7O-B)");

// --- Schema / registry ---
{
  check("testimonial exists in widgetRegistry", "testimonial" in widgetRegistry);
  const placement = widgetRegistry.testimonial.defaultPlacement;
  check(
    "testimonial default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1,
  );
  const props = createDefaultWidget("testimonial").props as TestimonialWidgetProps;
  check("default quote empty + variant card + align center + showQuoteMark true", props.quote === "" && props.variant === "card" && props.align === "center" && props.showQuoteMark === true);
  check("variants = quote,card,spotlight", TESTIMONIAL_VARIANTS.join(",") === "quote,card,spotlight");
  check("aligns = start,center,end", TESTIMONIAL_ALIGNS.join(",") === "start,center,end");
}

// --- URL sanitizer ---
{
  for (const bad of ["javascript:alert(1)", " javascript:x", "data:image/png;base64,xx", "vbscript:x", "file:///x", "blob:https://x"]) {
    check(`safeTestimonialUrl rejects unsafe ${JSON.stringify(bad)}`, safeTestimonialUrl(bad) === undefined);
  }
  check("safeTestimonialUrl accepts https", safeTestimonialUrl("https://x.com/a.jpg") === "https://x.com/a.jpg");
  check("safeTestimonialUrl rejects relative", safeTestimonialUrl("/a.jpg") === undefined);
}

// --- Normalization (malformed fields safe) ---
{
  const empty = normalizeTestimonialProps(undefined);
  check("normalize undefined → empty quote", empty.quote === "");
  check("normalize falls back variant=card, align=center", empty.variant === "card" && empty.align === "center");
  check("normalize default showQuoteMark=true", empty.showQuoteMark === true);

  const messy = normalizeTestimonialProps({
    quote: 123 as unknown as string,
    authorName: "  Jane  ",
    authorRole: 7 as unknown as string,
    mediaAssetId: 5 as unknown as string,
    imageUrl: "javascript:alert(1)",
    variant: "fancy",
    align: "middle",
    showQuoteMark: false,
  } as unknown);
  check("non-string quote coerced to empty", messy.quote === "");
  check("authorName coerced (not trimmed mid — kept as-is string)", typeof messy.authorName === "string");
  check("non-string authorRole dropped", messy.authorRole === undefined);
  check("invalid mediaAssetId → null", messy.mediaAssetId === null);
  check("unsafe imageUrl dropped", messy.imageUrl === undefined);
  check("invalid variant → card", messy.variant === "card");
  check("invalid align → center", messy.align === "center");
  check("explicit false disables quote mark", messy.showQuoteMark === false);

  // showQuoteMark default-on unless explicit false
  check("missing showQuoteMark stays true", normalizeTestimonialProps({ quote: "x" }).showQuoteMark === true);

  const input: TestimonialWidgetProps = { quote: "Q", authorName: "A" };
  const snapshot = JSON.stringify(input);
  normalizeTestimonialProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);

  // setTestimonialField sanitizes
  const set = setTestimonialField({ quote: "Q" }, { imageUrl: "javascript:x", variant: "spotlight" });
  check("setTestimonialField drops unsafe imageUrl", set.imageUrl === undefined);
  check("setTestimonialField sets variant", set.variant === "spotlight");
}

// --- Public renderer (semantic, zero JS) ---
{
  const props = { quote: "Great program!", authorName: "Dana Levi", authorRole: "Graduate", avatarUrl: "/media/avatar-1", variant: "card" as const, align: "center" as const, showQuoteMark: true };
  const html = renderToStaticMarkup(createElement(TestimonialWidget, props));
  check("wrapper marker present", html.includes('data-widget="testimonial"'));
  check("renders semantic <figure>", html.includes("<figure"));
  check("renders <blockquote>", html.includes("<blockquote"));
  check("renders <figcaption>", html.includes("<figcaption"));
  check("quote text rendered", html.includes("Great program!"));
  check("author + role rendered", html.includes("Dana Levi") && html.includes("Graduate"));
  check("avatar resolved url rendered", html.includes('src="/media/avatar-1"'));
  check("quote mark rendered", html.includes("&ldquo;") || html.includes("“"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("empty quote renders nothing", renderToStaticMarkup(createElement(TestimonialWidget, { quote: "   ", avatarUrl: null, variant: "card", align: "center", showQuoteMark: true })) === "");
  // quote mark hidden when disabled
  const noMark = renderToStaticMarkup(createElement(TestimonialWidget, { quote: "Hi", avatarUrl: null, variant: "quote", align: "start", showQuoteMark: false }));
  check("quote mark hidden when showQuoteMark=false", !noMark.includes("&ldquo;") && !noMark.includes("“"));
}

// --- Source-level ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TestimonialWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/testimonial-utils.ts", "utf8");
  check("WidgetRenderer has testimonial branch", widgetRenderer.includes('case "testimonial"'));
  check("TestimonialWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("testimonial-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("TestimonialWidget has no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("TestimonialWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("TestimonialWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect|setInterval/.test(widgetSrc));
}

// --- Media traversal ---
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "t1", type: "testimonial", props: { quote: "Q", mediaAssetId: "asset-av" } } as never,
          { id: "t2", type: "testimonial", props: { quote: "Q2", mediaAssetId: null } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("media traversal collects testimonial avatar id", collected.includes("asset-av"));
  check("null testimonial mediaAssetId not collected", !collected.includes("null"));
  check("media traversal still collects image id", collected.includes("asset-img"));
  check("collected ids unique", new Set(collected).size === collected.length && collected.length === 2);
}

// --- Profiles / palette ---
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const footer = getDesignUnitProfile("footer");
  const header = getDesignUnitProfile("header");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const card = getDesignUnitProfile("card");
  check("page palette includes testimonial", page.allowedWidgetTypes.includes("testimonial"));
  check("component palette includes testimonial", component.allowedWidgetTypes.includes("testimonial"));
  check("footer palette excludes testimonial", !footer.allowedWidgetTypes.includes("testimonial"));
  check("header palette excludes testimonial", !header.allowedWidgetTypes.includes("testimonial"));
  check("hero palette excludes testimonial", !hero.allowedWidgetTypes.includes("testimonial"));
  check("cta palette excludes testimonial", !cta.allowedWidgetTypes.includes("testimonial"));
  check("card palette excludes testimonial", !card.allowedWidgetTypes.includes("testimonial"));
  check("tabs nested palette excludes testimonial", !getAllowedNestedWidgetTypes("tabs").includes("testimonial"));
  check("accordion nested palette excludes testimonial", !getAllowedNestedWidgetTypes("accordion").includes("testimonial"));
  check("cardsGrid nested palette excludes testimonial", !getAllowedNestedWidgetTypes("cardsGrid").includes("testimonial"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.testimonial;
  check("testimonial label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.testimonial === "string");
  check("testimonial inspector strings present", typeof t.quoteLabel === "string" && typeof t.variantOptions.spotlight === "string" && typeof t.invalidUrlHint === "string");
}

// --- Regression ---
{
  for (const t of ["logoStrip", "socialLinks", "stats", "gallery", "tabs", "accordion", "cards", "cardsGrid"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} testimonial assertion(s) failed.`);
  process.exit(1);
}
console.log("\ntestimonial assertions passed.");
