/**
 * X7M-A media widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/media-widgets.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { getDesignUnitProfile } from "./design-unit-profiles";
import {
  buildEmbedSrc,
  isSafeVideoUrl,
  normalizeEmbedProps,
  normalizeVideoProps,
  parseEmbedUrl,
} from "./embed-utils";
import { EmbedWidget } from "./renderer/widgets/EmbedWidget";
import { VideoWidget } from "./renderer/widgets/VideoWidget";
import { SectionRenderer } from "./renderer/SectionRenderer";
import type {
  EmbedWidgetProps,
  GridSection,
  VideoWidgetProps,
  WidgetPlacement,
  WidgetType,
} from "./schema";
import { getAllowedNestedWidgetTypes } from "./container-widgets";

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

function hasRawRglKeys(placement: Omit<WidgetPlacement, "widgetId">): boolean {
  return ["x", "y", "w", "h"].some((key) => key in placement);
}

console.log("media-widgets assertions (X7M-A)");

// Registry/defaults.
for (const type of ["video", "embed"] as WidgetType[]) {
  check(`${type} exists in widgetRegistry`, type in widgetRegistry);
  check(
    `${type} default placement is canonical`,
    !hasRawRglKeys(widgetRegistry[type].defaultPlacement),
  );
  const widget = createDefaultWidget(type);
  check(`${type} default widget has matching type`, widget.type === type);
  check(`${type} default widget has no raw style field`, !("style" in widget));
}

check(
  "video default is full-width with usable height",
  widgetRegistry.video.defaultPlacement.col === 1 &&
    widgetRegistry.video.defaultPlacement.colSpan === 12 &&
    widgetRegistry.video.defaultPlacement.rowSpan >= 6 &&
    widgetRegistry.video.constraints.minColSpan >= 4,
);
check(
  "embed default is full-width with usable height",
  widgetRegistry.embed.defaultPlacement.col === 1 &&
    widgetRegistry.embed.defaultPlacement.colSpan === 12 &&
    widgetRegistry.embed.defaultPlacement.rowSpan >= 6 &&
    widgetRegistry.embed.constraints.minColSpan >= 4,
);

// Video normalization/security.
{
  const normalized = normalizeVideoProps({
    src: "javascript:alert(1)",
    posterUrl: "data:text/html,x",
    autoplay: true,
    muted: false,
    controls: undefined,
    playsInline: undefined,
    aspectRatio: "bad",
  } as unknown as VideoWidgetProps);
  check("invalid video src is dropped", normalized.src === "");
  check("invalid poster URL is dropped", normalized.posterUrl === "");
  check("video controls default true", normalized.controls === true);
  check("video playsInline default true", normalized.playsInline === true);
  check("video autoplay forces muted", Boolean(normalized.autoplay && normalized.muted));
  check("invalid video aspect ratio falls back", normalized.aspectRatio === "16:9");
  check("same-origin relative video URL is allowed", isSafeVideoUrl("/media/video.mp4"));
  check("https video URL is allowed", isSafeVideoUrl("https://example.com/video.mp4"));
  check("scheme-relative video URL is rejected", !isSafeVideoUrl("//example.com/video.mp4"));
  check("javascript video URL is rejected", !isSafeVideoUrl("javascript:alert(1)"));

  const missing = renderToStaticMarkup(
    createElement(VideoWidget, { props: widgetRegistry.video.defaultProps }),
  );
  check("missing video source renders placeholder", missing.includes("border-dashed"));
  check("missing video source does not render source tag", !missing.includes("<source"));

  const valid = renderToStaticMarkup(
    createElement(VideoWidget, {
      props: {
        src: "https://cdn.example.com/demo.mp4",
        posterUrl: "/poster.jpg",
        title: "Demo",
        controls: true,
        autoplay: false,
        muted: false,
        loop: true,
        playsInline: true,
        aspectRatio: "16:9",
      },
    }),
  );
  check("valid video renders a video element", valid.includes("<video"));
  check("valid video renders a safe source URL", valid.includes('src="https://cdn.example.com/demo.mp4"'));
  check("video renderer does not echo unsafe javascript URLs", !valid.includes("javascript:"));
}

// Embed parsing/building/security.
{
  check(
    "YouTube watch URL parses",
    parseEmbedUrl("https://www.youtube.com/watch?v=abc123_DEF")?.videoId ===
      "abc123_DEF",
  );
  check(
    "YouTube short URL parses",
    parseEmbedUrl("https://youtu.be/abc123")?.provider === "youtube",
  );
  check(
    "YouTube embed URL parses",
    parseEmbedUrl("https://www.youtube.com/embed/abc123")?.videoId === "abc123",
  );
  check(
    "YouTube shorts URL parses",
    parseEmbedUrl("https://youtube.com/shorts/abc123")?.videoId === "abc123",
  );
  check(
    "Vimeo URL parses",
    parseEmbedUrl("https://vimeo.com/123456")?.videoId === "123456",
  );
  check(
    "Vimeo player URL parses",
    parseEmbedUrl("https://player.vimeo.com/video/123456")?.provider === "vimeo",
  );
  check("playlist-only YouTube URL rejected", parseEmbedUrl("https://youtube.com/playlist?list=abc") === null);
  check("javascript embed URL rejected", parseEmbedUrl("javascript:alert(1)") === null);
  check("data embed URL rejected", parseEmbedUrl("data:text/html,<iframe>") === null);
  check("unsupported embed provider rejected", parseEmbedUrl("https://example.com/watch?v=abc123") === null);
  check("non-numeric Vimeo id rejected", parseEmbedUrl("https://vimeo.com/channels/staffpicks") === null);

  const normalized = normalizeEmbedProps({
    url: "https://www.youtube.com/watch?v=abc123",
    provider: "vimeo",
    videoId: "999999",
  } as EmbedWidgetProps);
  check("normalizeEmbedProps prefers parsed URL provider/id", normalized.provider === "youtube" && normalized.videoId === "abc123");

  const nocookie = buildEmbedSrc({
    provider: "youtube",
    videoId: "abc123",
    privacyEnhanced: true,
  });
  check("privacy-enhanced YouTube uses nocookie host", nocookie === "https://www.youtube-nocookie.com/embed/abc123");
  check(
    "regular YouTube uses allowlisted host",
    buildEmbedSrc({ provider: "youtube", videoId: "abc123", privacyEnhanced: false }) ===
      "https://www.youtube.com/embed/abc123",
  );
  check(
    "Vimeo embed source is constructed from numeric ID",
    buildEmbedSrc({ provider: "vimeo", videoId: "123456" }) ===
      "https://player.vimeo.com/video/123456",
  );
  check("invalid embed data builds no src", buildEmbedSrc({ provider: "youtube", videoId: "<script>" }) === null);

  const rawUrl = "https://www.youtube.com/watch?v=abc123";
  const html = renderToStaticMarkup(
    createElement(EmbedWidget, {
      props: { url: rawUrl, title: "Demo", privacyEnhanced: true },
    }),
  );
  check("valid embed renders iframe", html.includes("<iframe"));
  check("iframe src is constructed, not the raw user URL", html.includes("youtube-nocookie.com/embed/abc123") && !html.includes(rawUrl));
  check("iframe has lazy loading", html.includes('loading="lazy"'));
  check("iframe has referrer policy", html.includes("strict-origin-when-cross-origin"));
  check("iframe has playback allowlist", html.includes("encrypted-media") && html.includes("picture-in-picture"));

  const unsafe = renderToStaticMarkup(
    createElement(EmbedWidget, {
      props: { url: '"><script>alert(1)</script>' },
    }),
  );
  check("invalid embed renders placeholder", unsafe.includes("border-dashed"));
  check("invalid embed renders no iframe", !unsafe.includes("<iframe"));
  check("embed renderer never emits script tags", !unsafe.includes("<script"));
}

// Public section rendering and profile policy.
{
  const video = createDefaultWidget("video");
  video.props.src = "https://cdn.example.com/demo.mp4";
  const embed = createDefaultWidget("embed");
  embed.props.url = "https://vimeo.com/123456";
  const section: GridSection = {
    id: "media-sec",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [video, embed],
    layouts: {
      desktop: [
        { widgetId: video.id, col: 1, row: 1, colSpan: 12, rowSpan: 6 },
        { widgetId: embed.id, col: 1, row: 7, colSpan: 12, rowSpan: 6 },
      ],
      tablet: [
        { widgetId: video.id, col: 1, row: 1, colSpan: 8, rowSpan: 6 },
        { widgetId: embed.id, col: 1, row: 7, colSpan: 8, rowSpan: 6 },
      ],
      mobile: [
        { widgetId: video.id, col: 1, row: 1, colSpan: 4, rowSpan: 6 },
        { widgetId: embed.id, col: 1, row: 7, colSpan: 4, rowSpan: 6 },
      ],
    },
  };
  const html = renderToStaticMarkup(createElement(SectionRenderer, { section }));
  check("public section renders video", html.includes("<video"));
  check("public section renders iframe", html.includes("<iframe"));
  check("public section has no RGL markers", !RGL_RE.test(html));
  check("public section has no editor chrome", !/data-editor|EditorVideoPreview|EditorEmbedPreview/.test(html));
  check("public section has no pointer-events blocker", !/pointer-events\s*:\s*none|pointer-events-none/.test(html));

  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const header = getDesignUnitProfile("header");
  const footer = getDesignUnitProfile("footer");
  for (const type of ["video", "embed"] as WidgetType[]) {
    check(`page allows ${type}`, page.allowedWidgetTypes.includes(type));
    check(`component allows ${type}`, component.allowedWidgetTypes.includes(type));
    check(`hero excludes ${type}`, !hero.allowedWidgetTypes.includes(type));
    check(`cta excludes ${type}`, !cta.allowedWidgetTypes.includes(type));
    check(`header excludes ${type}`, !header.allowedWidgetTypes.includes(type));
    check(`footer excludes ${type}`, !footer.allowedWidgetTypes.includes(type));
    check(`tabs nested palette excludes ${type}`, !getAllowedNestedWidgetTypes("tabs").includes(type));
    check(`accordion nested palette excludes ${type}`, !getAllowedNestedWidgetTypes("accordion").includes(type));
  }
}

// Source-level checks.
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const embedWidget = readFileSync("src/lib/grid-cms/renderer/widgets/EmbedWidget.tsx", "utf8");
  const videoWidget = readFileSync("src/lib/grid-cms/renderer/widgets/VideoWidget.tsx", "utf8");
  const embedUtils = readFileSync("src/lib/grid-cms/embed-utils.ts", "utf8");
  const gridEditor = readFileSync("src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx", "utf8");
  const pkg = readFileSync("package.json", "utf8");

  check("WidgetRenderer has video branch", widgetRenderer.includes('case "video"'));
  check("WidgetRenderer has embed branch", widgetRenderer.includes('case "embed"'));
  check("EmbedWidget does not use dangerouslySetInnerHTML", !embedWidget.includes("dangerouslySetInnerHTML"));
  check("EmbedWidget declares allowFullScreen", embedWidget.includes("allowFullScreen"));
  check("VideoWidget does not use dangerouslySetInnerHTML", !videoWidget.includes("dangerouslySetInnerHTML"));
  check("embed helpers construct provider URLs", embedUtils.includes("youtube-nocookie.com") && embedUtils.includes("player.vimeo.com/video"));
  check("embed helpers do not return raw URL as iframe src", !embedUtils.includes("return raw.url") && !embedUtils.includes("return url;"));
  check("editor has non-playing media previews", gridEditor.includes("EditorVideoPreview") && gridEditor.includes("EditorEmbedPreview"));
  check("package.json unchanged by media widgets (no video/embed package)", !pkg.includes("youtube-player") && !pkg.includes("@vimeo"));
}

if (failures > 0) {
  console.error(`\n${failures} media-widget assertion(s) failed.`);
  process.exit(1);
}

console.log("\nmedia-widgets assertions passed.");
