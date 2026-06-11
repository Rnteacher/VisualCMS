/**
 * X7O-D Map widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/map.assertions.ts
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
  MAP_ASPECT_RATIOS,
  MAP_PROVIDERS,
  normalizeMapProps,
  sanitizeMapEmbedUrl,
} from "./map-utils";
import { MapWidget } from "./renderer/widgets/MapWidget";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, MapWidgetProps, WidgetType } from "./schema";

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

const mapT = he.admin.pages.detail.structuredEditor.widgetEditor.map;

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

const GOOD_GOOGLE = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3";
const GOOD_GOOGLE_MAPS_HOST = "https://maps.google.com/maps?q=place&output=embed";
const GOOD_OSM = "https://www.openstreetmap.org/export/embed.html?bbox=1,2,3,4&layer=mapnik";

console.log("map assertions (X7O-D)");

// --- Schema / registry ---
{
  check("map exists in widgetRegistry", "map" in widgetRegistry);
  const placement = widgetRegistry.map.defaultPlacement;
  check(
    "map default placement canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1 && placement.colSpan === 12 && placement.rowSpan === 5,
  );
  const props = createDefaultWidget("map").props as MapWidgetProps;
  check("default provider=googleMaps, empty embedUrl, aspect 16:9", props.provider === "googleMaps" && props.embedUrl === "" && props.aspectRatio === "16:9");
  check("option constants", MAP_PROVIDERS.join(",") === "googleMaps,openStreetMap" && MAP_ASPECT_RATIOS.join(",") === "16:9,4:3,1:1");
}

// --- sanitizeMapEmbedUrl allowlist (security; fail-closed) ---
{
  // Accepts only approved provider embed URLs.
  check("accepts google maps/embed", sanitizeMapEmbedUrl(GOOD_GOOGLE) !== null);
  check("accepts maps.google.com/maps", sanitizeMapEmbedUrl(GOOD_GOOGLE_MAPS_HOST) !== null);
  check("accepts openstreetmap export/embed.html", sanitizeMapEmbedUrl(GOOD_OSM) !== null);
  check("accepts google with www stripped equivalently", sanitizeMapEmbedUrl("https://google.com/maps/embed?pb=x") !== null);

  // Rejects dangerous schemes.
  for (const bad of ["javascript:alert(1)", "data:text/html,<b>x", "vbscript:msgbox", "file:///etc/passwd", "blob:https://x"]) {
    check(`rejects dangerous scheme ${JSON.stringify(bad)}`, sanitizeMapEmbedUrl(bad) === null);
  }
  // Rejects http (non-https).
  check("rejects http (non-https)", sanitizeMapEmbedUrl("http://www.google.com/maps/embed?pb=x") === null);
  // Rejects unknown hosts and look-alikes.
  check("rejects unknown host", sanitizeMapEmbedUrl("https://evil.com/maps/embed?pb=x") === null);
  check("rejects look-alike host", sanitizeMapEmbedUrl("https://google.com.evil.com/maps/embed") === null);
  check("rejects google non-embed path", sanitizeMapEmbedUrl("https://www.google.com/search?q=x") === null);
  check("rejects osm non-embed path", sanitizeMapEmbedUrl("https://www.openstreetmap.org/about") === null);
  // Rejects raw <iframe> HTML and non-strings.
  check("rejects raw <iframe> markup", sanitizeMapEmbedUrl('<iframe src="https://www.google.com/maps/embed?pb=x"></iframe>') === null);
  check("rejects non-string", sanitizeMapEmbedUrl(123 as unknown) === null && sanitizeMapEmbedUrl(null) === null);
  check("rejects empty", sanitizeMapEmbedUrl("   ") === null);
}

// --- Normalization ---
{
  const empty = normalizeMapProps(undefined);
  check("normalize undefined → defaults", empty.provider === "googleMaps" && empty.embedUrl === "" && empty.aspectRatio === "16:9");
  const messy = normalizeMapProps({ provider: "bing", embedUrl: GOOD_OSM, title: "X", aspectRatio: "21:9" } as unknown);
  check("invalid provider → googleMaps", messy.provider === "googleMaps");
  check("invalid aspectRatio → 16:9", messy.aspectRatio === "16:9");
  check("embedUrl preserved for editing", messy.embedUrl === GOOD_OSM);
  // Unsafe URL is preserved in props (for editing) but never rendered as iframe.
  const unsafe = normalizeMapProps({ embedUrl: "javascript:alert(1)" });
  check("normalize keeps raw embedUrl (renderer sanitizes)", unsafe.embedUrl === "javascript:alert(1)");

  const input: MapWidgetProps = { provider: "openStreetMap", embedUrl: GOOD_OSM };
  const snapshot = JSON.stringify(input);
  normalizeMapProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Public renderer (iframe only when allowlisted; placeholder otherwise) ---
{
  const good = renderToStaticMarkup(createElement(MapWidget, { props: { provider: "googleMaps", embedUrl: GOOD_GOOGLE, title: "Our location", aspectRatio: "16:9" } }));
  check("wrapper marker present", good.includes('data-widget="map"'));
  check("valid url renders an <iframe>", good.includes("<iframe"));
  check("iframe src is the allowlisted url", good.includes("https://www.google.com/maps/embed"));
  check("iframe has title", good.includes('title="Our location"'));
  check("iframe is sandboxed", good.includes("sandbox="));
  check("iframe has referrerpolicy", /referrerpolicy=/i.test(good));
  check("iframe lazy-loads", good.includes('loading="lazy"'));
  check("renderer RGL-free", !RGL_RE.test(good));
  check("renderer emits no <script>", !good.includes("<script"));

  const bad = renderToStaticMarkup(createElement(MapWidget, { props: { provider: "googleMaps", embedUrl: "javascript:alert(1)", title: "", aspectRatio: "4:3" } }));
  check("invalid url renders NO iframe", !bad.includes("<iframe"));
  check("invalid url renders placeholder text", bad.includes(mapT.placeholder));
  check("invalid url output has no javascript: payload", !bad.includes("javascript:"));

  const empty = renderToStaticMarkup(createElement(MapWidget, { props: { provider: "googleMaps", embedUrl: "", title: "", aspectRatio: "16:9" } }));
  check("empty url renders placeholder, not iframe", !empty.includes("<iframe") && empty.includes(mapT.placeholder));
}

// --- Source-level ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/MapWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/map-utils.ts", "utf8");
  check("WidgetRenderer has map branch", widgetRenderer.includes('case "map"'));
  check("MapWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("map-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("MapWidget no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("MapWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("MapWidget has no event handlers / hooks / script", !/onClick|addEventListener|useState|useEffect|<script/.test(widgetSrc));
  check("MapWidget builds src only via sanitizeMapEmbedUrl", widgetSrc.includes("sanitizeMapEmbedUrl"));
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
          { id: "mp", type: "map", props: { provider: "googleMaps", embedUrl: GOOD_GOOGLE } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("map contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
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
  check("page palette includes map", page.allowedWidgetTypes.includes("map"));
  check("component palette includes map", component.allowedWidgetTypes.includes("map"));
  check("footer excludes map", !footer.allowedWidgetTypes.includes("map"));
  check("header excludes map", !header.allowedWidgetTypes.includes("map"));
  check("hero excludes map", !hero.allowedWidgetTypes.includes("map"));
  check("cta excludes map", !cta.allowedWidgetTypes.includes("map"));
  check("card excludes map", !card.allowedWidgetTypes.includes("map"));
  check("tabs nested palette excludes map", !getAllowedNestedWidgetTypes("tabs").includes("map"));
  check("accordion nested palette excludes map", !getAllowedNestedWidgetTypes("accordion").includes("map"));
  check("cardsGrid nested palette excludes map", !getAllowedNestedWidgetTypes("cardsGrid").includes("map"));
}

// --- i18n present ---
{
  check("map label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.map === "string");
  check("map inspector strings present", typeof mapT.embedUrlLabel === "string" && typeof mapT.invalidUrlHint === "string" && typeof mapT.placeholder === "string");
}

// --- Regression ---
{
  for (const t of ["timeline", "featureList", "faq", "socialLinks", "stats", "logoStrip", "testimonial", "gallery", "video", "embed", "tabs", "accordion", "cards", "cardsGrid"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} map assertion(s) failed.`);
  process.exit(1);
}
console.log("\nmap assertions passed.");
