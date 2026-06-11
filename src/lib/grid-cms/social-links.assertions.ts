/**
 * X7O-A Social Links widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/social-links.assertions.ts
 */

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { collectMediaAssetIds } from "./media-asset-ids";
import { getDesignUnitProfile } from "./design-unit-profiles";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import {
  MAX_SOCIAL_LINKS,
  SOCIAL_LINKS_ALIGNS,
  SOCIAL_LINKS_LAYOUTS,
  SOCIAL_LINKS_SIZES,
  SOCIAL_LINK_PLATFORMS,
  deepCloneSocialLinksProps,
  isSocialLinkPlatform,
  normalizeSocialLinksProps,
  resolveSocialLinks,
  sanitizeSocialHref,
} from "./social-links-utils";
import { SOCIAL_PLATFORM_ICONS } from "./icon-registry";
import { SocialLinksWidget } from "./renderer/widgets/SocialLinksWidget";
import { he } from "@/lib/i18n/he";
import type {
  GridPageLayout,
  SocialLinkPlatform,
  SocialLinksWidgetProps,
  WidgetType,
} from "./schema";

// Fragmented RGL marker so this file stays out of the RGL full-presence scan.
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

console.log("social-links assertions (X7O-A)");

// --- Schema / registry ---
{
  check("socialLinks exists in widgetRegistry", "socialLinks" in widgetRegistry);
  const placement = widgetRegistry.socialLinks.defaultPlacement;
  check(
    "socialLinks default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) &&
      placement.col === 1 &&
      placement.colSpan === 6 &&
      placement.rowSpan === 2,
  );
  const widget = createDefaultWidget("socialLinks");
  const props = widget.props as SocialLinksWidgetProps;
  check("default props seeds links with unique ids", Array.isArray(props.links) && props.links.length >= 1 && new Set(props.links.map((l) => l.id)).size === props.links.length);
  check("default layout=row, size=md, align=start", props.layout === "row" && props.size === "md" && props.align === "start");
  check("default showLabels=false", props.showLabels === false);
  check("two default widgets have disjoint link ids", (() => {
    const a = (createDefaultWidget("socialLinks").props as SocialLinksWidgetProps).links.map((l) => l.id);
    const b = (createDefaultWidget("socialLinks").props as SocialLinksWidgetProps).links.map((l) => l.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
}

// --- Platform allowlist ---
{
  check("SOCIAL_LINK_PLATFORMS has 10 curated platforms", SOCIAL_LINK_PLATFORMS.length === 10);
  check("isSocialLinkPlatform accepts approved", isSocialLinkPlatform("instagram") && isSocialLinkPlatform("whatsapp"));
  check("isSocialLinkPlatform rejects arbitrary", !isSocialLinkPlatform("myspace") && !isSocialLinkPlatform(""));
  check("every platform has an icon mapping", SOCIAL_LINK_PLATFORMS.every((p) => typeof SOCIAL_PLATFORM_ICONS[p] === "function" || typeof SOCIAL_PLATFORM_ICONS[p] === "object"));
}

// --- URL sanitizer (security) ---
{
  // dangerous schemes rejected for every platform
  for (const bad of ["javascript:alert(1)", " javascript:alert(1)", "JAVASCRIPT:alert(1)", "java\nscript:alert(1)", "data:text/html,<b>x", "vbscript:msgbox", "file:///etc/passwd", "blob:https://x"]) {
    check(`sanitizer rejects unsafe ${JSON.stringify(bad)}`, sanitizeSocialHref("website", bad) === null);
  }
  // website / brand: http(s) only
  check("website accepts https", sanitizeSocialHref("website", "https://example.com") === "https://example.com");
  check("website accepts http", sanitizeSocialHref("website", "http://example.com") === "http://example.com");
  check("website rejects ftp", sanitizeSocialHref("website", "ftp://example.com") === null);
  check("website rejects bare path", sanitizeSocialHref("website", "/relative") === null);
  check("instagram accepts https only", sanitizeSocialHref("instagram", "https://instagram.com/x") === "https://instagram.com/x" && sanitizeSocialHref("instagram", "instagram.com/x") === null);
  // email
  check("email keeps mailto:", sanitizeSocialHref("email", "mailto:a@b.com") === "mailto:a@b.com");
  check("email prefixes bare address", sanitizeSocialHref("email", "a@b.com") === "mailto:a@b.com");
  check("email rejects non-email", sanitizeSocialHref("email", "not-an-email") === null);
  // phone
  check("phone keeps tel:", sanitizeSocialHref("phone", "tel:+972500000000") === "tel:+972500000000");
  check("phone prefixes + normalizes spaces", sanitizeSocialHref("phone", "+972 50 123 4567") === "tel:+972501234567");
  check("phone rejects letters", sanitizeSocialHref("phone", "callme") === null);
  // whatsapp: only wa.me / api.whatsapp.com
  check("whatsapp accepts wa.me", sanitizeSocialHref("whatsapp", "https://wa.me/972500000000") === "https://wa.me/972500000000");
  check("whatsapp accepts api.whatsapp.com", sanitizeSocialHref("whatsapp", "https://api.whatsapp.com/send?phone=1") === "https://api.whatsapp.com/send?phone=1");
  check("whatsapp rejects other https host", sanitizeSocialHref("whatsapp", "https://evil.com/wa") === null);
  check("empty href → null", sanitizeSocialHref("website", "   ") === null);
}

// --- Normalization ---
{
  const empty = normalizeSocialLinksProps(undefined);
  check("normalize handles undefined → empty links", empty.links.length === 0);
  check("normalize falls back layout=row", empty.layout === "row");

  // unknown platform items dropped; invalid options fall back
  const messy = normalizeSocialLinksProps({
    links: [
      { id: "a", platform: "website", href: "https://x.com" },
      { id: "b", platform: "myspace", href: "https://y.com" }, // unknown → dropped
      { platform: "email", href: "a@b.com" }, // missing id → repaired
      "nope" as unknown,
    ],
    layout: "spiral",
    size: "huge",
    align: "middle",
    showLabels: "yes",
  } as unknown);
  check("unknown platform dropped", messy.links.length === 2);
  check("ids are unique after repair", new Set(messy.links.map((l) => l.id)).size === messy.links.length);
  check("invalid layout → row", messy.layout === "row");
  check("invalid size → md", messy.size === "md");
  check("invalid align → start", messy.align === "start");
  check("non-boolean showLabels → false", messy.showLabels === false);

  // duplicate ids repaired
  const dup = normalizeSocialLinksProps({
    links: [
      { id: "same", platform: "website", href: "https://a.com" },
      { id: "same", platform: "github", href: "https://github.com/x" },
    ],
  });
  check("duplicate link ids repaired", new Set(dup.links.map((l) => l.id)).size === 2);

  // cap at MAX_SOCIAL_LINKS
  const many = normalizeSocialLinksProps({
    links: Array.from({ length: MAX_SOCIAL_LINKS + 8 }, (_, i) => ({ id: `i-${i}`, platform: "website", href: "https://x.com" })),
  });
  check("link count capped at MAX_SOCIAL_LINKS", many.links.length === MAX_SOCIAL_LINKS);

  // no mutation of input
  const input: SocialLinksWidgetProps = { links: [{ id: "z", platform: "website", href: "https://z.com" }] };
  const snapshot = JSON.stringify(input);
  normalizeSocialLinksProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);

  // option constants
  check("layouts = row,column,grid", SOCIAL_LINKS_LAYOUTS.join(",") === "row,column,grid");
  check("sizes = sm,md,lg", SOCIAL_LINKS_SIZES.join(",") === "sm,md,lg");
  check("aligns = start,center,end", SOCIAL_LINKS_ALIGNS.join(",") === "start,center,end");
}

// --- resolveSocialLinks attaches safe href / null ---
{
  const resolved = resolveSocialLinks({
    links: [
      { id: "a", platform: "website", href: "https://safe.com" },
      { id: "b", platform: "website", href: "javascript:alert(1)" }, // unsafe → null
      { id: "c", platform: "email", href: "a@b.com" },
    ],
  });
  check("safe href resolved", resolved[0].safeHref === "https://safe.com");
  check("unsafe href resolved to null", resolved[1].safeHref === null);
  check("email resolved to mailto", resolved[2].safeHref === "mailto:a@b.com");
}

// --- Public renderer ---
{
  const props: SocialLinksWidgetProps = {
    links: [
      { id: "a", platform: "website", href: "https://safe.example", label: "Site" },
      { id: "b", platform: "website", href: "javascript:alert(1)", label: "Evil" },
      { id: "c", platform: "email", href: "hi@example.com" },
    ],
    layout: "row",
    size: "md",
    showLabels: true,
    align: "center",
  };
  const html = renderToStaticMarkup(createElement(SocialLinksWidget, { props }));
  check("wrapper marker present", html.includes('data-widget="socialLinks"'));
  check("safe link rendered as <a>", html.includes('href="https://safe.example"'));
  check("safe external link is rel-protected", html.includes('rel="noopener noreferrer nofollow"'));
  check("email rendered as mailto", html.includes('href="mailto:hi@example.com"'));
  check("unsafe link NOT rendered as <a href>", !html.includes("javascript:"));
  check("unsafe link rendered as non-clickable placeholder span", html.includes('aria-disabled="true"'));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("renderer emits no <iframe>", !html.includes("<iframe"));
  check("empty social links renders nothing", renderToStaticMarkup(createElement(SocialLinksWidget, { props: { links: [] } })) === "");
}

// --- Source-level (no client JS / no raw HTML) ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/SocialLinksWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/social-links-utils.ts", "utf8");
  check("WidgetRenderer has socialLinks branch", widgetRenderer.includes('case "socialLinks"'));
  check("SocialLinksWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("social-links-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("SocialLinksWidget has no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("SocialLinksWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("SocialLinksWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect/.test(widgetSrc));
  check("social-links-utils has no raw <svg>/<path>", !/<svg|<path/.test(utilsSrc));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: SocialLinksWidgetProps = {
    links: [
      { id: "a", platform: "website", href: "https://a.com", label: "A" },
      { id: "b", platform: "github", href: "https://github.com/x" },
    ],
    layout: "grid",
    size: "lg",
    showLabels: true,
    align: "end",
  };
  const clone = deepCloneSocialLinksProps(props);
  const origIds = new Set(props.links.map((l) => l.id));
  check("deep clone regenerates link ids", clone.links.every((l) => !origIds.has(l.id)));
  check("deep clone preserves platform/href/label", clone.links[0].platform === "website" && clone.links[0].href === "https://a.com" && clone.links[0].label === "A");
  check("deep clone preserves options", clone.layout === "grid" && clone.size === "lg" && clone.showLabels === true && clone.align === "end");

  const widget = { id: "sl", type: "socialLinks" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "sl", col: 1, row: 1, colSpan: 6, rowSpan: 2 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "sl");
  check("duplicateWidgetInLayout duplicates a socialLinks widget", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupLinks = (dupWidget?.props as SocialLinksWidgetProps).links;
    check("duplicated widget has independent link ids", dupLinks.every((l) => !origIds.has(l.id)));
  }

  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as SocialLinksWidgetProps).links.map((l) => l.id);
  const bIds = (insertB[0].widgets[0].props as SocialLinksWidgetProps).links.map((l) => l.id);
  const aSet = new Set(aIds);
  check("pattern insert regenerates link ids", aIds.every((id) => !origIds.has(id)));
  check("two pattern inserts share no link ids", bIds.every((id) => !aSet.has(id)));
}

// --- Media traversal unaffected ---
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "sl", type: "socialLinks", props: { links: [{ id: "a", platform: "website", href: "https://x.com" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("socialLinks contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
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
  check("page palette includes socialLinks", page.allowedWidgetTypes.includes("socialLinks"));
  check("component palette includes socialLinks", component.allowedWidgetTypes.includes("socialLinks"));
  check("footer palette includes socialLinks", footer.allowedWidgetTypes.includes("socialLinks"));
  check("header palette excludes socialLinks", !header.allowedWidgetTypes.includes("socialLinks"));
  check("hero palette excludes socialLinks", !hero.allowedWidgetTypes.includes("socialLinks"));
  check("cta palette excludes socialLinks", !cta.allowedWidgetTypes.includes("socialLinks"));
  check("card palette excludes socialLinks", !card.allowedWidgetTypes.includes("socialLinks"));
  check("tabs nested palette excludes socialLinks", !getAllowedNestedWidgetTypes("tabs").includes("socialLinks"));
  check("accordion nested palette excludes socialLinks", !getAllowedNestedWidgetTypes("accordion").includes("socialLinks"));
  check("cardsGrid nested palette excludes socialLinks", !getAllowedNestedWidgetTypes("cardsGrid").includes("socialLinks"));
}

// --- i18n present (no raw Hebrew needed in TS) ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.socialLinks;
  check("socialLinks label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.socialLinks === "string");
  check("platformNames cover all platforms", SOCIAL_LINK_PLATFORMS.every((p: SocialLinkPlatform) => typeof t.platformNames[p] === "string" && t.platformNames[p].length > 0));
  check("hrefHelp covers all platforms", SOCIAL_LINK_PLATFORMS.every((p) => typeof t.hrefHelp[p] === "string"));
}

// --- Regression ---
{
  for (const t of ["gallery", "video", "embed", "tabs", "accordion", "cards", "cardsGrid", "hero", "cta"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} social-links assertion(s) failed.`);
  process.exit(1);
}
console.log("\nsocial-links assertions passed.");
