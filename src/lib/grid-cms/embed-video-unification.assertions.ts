/**
 * embed-video-unification.assertions — Phase W1 (Video unification)
 *
 * Run: npx tsx src/lib/grid-cms/embed-video-unification.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildEmbedSrc,
  detectVideoSource,
  embedToVideoProps,
  normalizeVideoProps,
} from "./embed-utils";
import { normalizeGridPageLayout } from "./validate";
import { VideoWidget } from "./renderer/widgets/VideoWidget";
import type { EmbedWidgetProps, GridPageLayout, VideoWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("embed/video unification assertions");

// --- detectVideoSource ---------------------------------------------------
check("youtube watch URL → embed", (() => {
  const s = detectVideoSource("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  return s.kind === "embed" && s.provider === "youtube" && s.embedSrc === "https://www.youtube.com/embed/dQw4w9WgXcQ";
})());
check("youtu.be short URL → embed", detectVideoSource("https://youtu.be/dQw4w9WgXcQ").kind === "embed");
check("youtube shorts URL → embed", detectVideoSource("https://www.youtube.com/shorts/dQw4w9WgXcQ").kind === "embed");
check("youtube embed URL → embed", detectVideoSource("https://www.youtube.com/embed/dQw4w9WgXcQ").kind === "embed");
check("privacyEnhanced uses youtube-nocookie host", (() => {
  const s = detectVideoSource("https://www.youtube.com/watch?v=dQw4w9WgXcQ", true);
  return s.kind === "embed" && s.embedSrc === "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
})());
check("vimeo URL → embed (player host)", (() => {
  const s = detectVideoSource("https://vimeo.com/123456789");
  return s.kind === "embed" && s.provider === "vimeo" && s.embedSrc === "https://player.vimeo.com/video/123456789";
})());
check("direct https mp4 → file", (() => {
  const s = detectVideoSource("https://cdn.example.com/clip.mp4");
  return s.kind === "file" && s.fileSrc === "https://cdn.example.com/clip.mp4";
})());
check("relative path → file", detectVideoSource("/media/clip.mp4").kind === "file");
check("javascript: URL → none", detectVideoSource("javascript:alert(1)").kind === "none");
check("protocol-relative // → none", detectVideoSource("//evil.com/x.mp4").kind === "none");
check("empty → none", detectVideoSource("").kind === "none" && detectVideoSource(undefined).kind === "none");

// --- embedToVideoProps ---------------------------------------------------
check("embed {provider,videoId} → video src canonical youtube", embedToVideoProps({ provider: "youtube", videoId: "dQw4w9WgXcQ" } as EmbedWidgetProps).src === "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
check("embed {provider,videoId} → video src canonical vimeo", embedToVideoProps({ provider: "vimeo", videoId: "123456789" } as EmbedWidgetProps).src === "https://vimeo.com/123456789");
check("embed url passes through as video src", embedToVideoProps({ url: "https://youtu.be/dQw4w9WgXcQ" } as EmbedWidgetProps).src === "https://youtu.be/dQw4w9WgXcQ");
check("embed carries title + aspectRatio + privacy", (() => {
  const v = embedToVideoProps({ provider: "youtube", videoId: "dQw4w9WgXcQ", title: "Hi", aspectRatio: "4:3", privacyEnhanced: true } as EmbedWidgetProps);
  return v.title === "Hi" && v.aspectRatio === "4:3" && v.privacyEnhanced === true;
})());
check("empty embed → video with empty src", embedToVideoProps({} as EmbedWidgetProps).src === "");

// --- equivalence: converted video renders the SAME iframe as the embed ----
{
  const embed: EmbedWidgetProps = { provider: "youtube", videoId: "dQw4w9WgXcQ", url: "", title: "", aspectRatio: "16:9", privacyEnhanced: true };
  const embedSrc = buildEmbedSrc(embed);
  const video = embedToVideoProps(embed);
  const detected = detectVideoSource(video.src, video.privacyEnhanced);
  check("embed iframe src equals converted-video iframe src", detected.kind === "embed" && detected.embedSrc === embedSrc);
}

// --- normalizeGridPageLayout converts embed widgets → video --------------
{
  const layout = {
    version: 1,
    sections: [
      {
        id: "s",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md" },
        widgets: [
          {
            id: "e1",
            type: "embed",
            props: { provider: "youtube", videoId: "dQw4w9WgXcQ", url: "", title: "T", aspectRatio: "16:9", privacyEnhanced: false },
            style: { border: { radius: "lg" } },
          },
        ],
        layouts: {},
      },
    ],
  } as unknown as GridPageLayout;
  const normalized = normalizeGridPageLayout(layout);
  const w = normalized.sections[0].widgets[0];
  check("embed widget migrated to type video", w.type === "video");
  check("migrated widget keeps its id", w.id === "e1");
  check("migrated widget keeps its style", JSON.stringify(w.style) === JSON.stringify({ border: { radius: "lg" } }));
  check("migrated video src resolves to an embed", detectVideoSource((w.props as VideoWidgetProps).src).kind === "embed");
}

// --- render --------------------------------------------------------------
function render(props: VideoWidgetProps): string {
  return renderToStaticMarkup(createElement(VideoWidget, { props }));
}
check("youtube src renders an iframe embed", (() => {
  const html = render(normalizeVideoProps({ src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }));
  return html.includes("<iframe") && html.includes("youtube.com/embed/dQw4w9WgXcQ") && html.includes('data-video-kind="embed"');
})());
check("mp4 src renders a native video", (() => {
  const html = render(normalizeVideoProps({ src: "https://cdn.example.com/clip.mp4" }));
  return html.includes("<video") && html.includes("clip.mp4") && html.includes('data-video-kind="file"');
})());
check("no/garbage src renders the placeholder", render(normalizeVideoProps({ src: "javascript:x" })).includes("min-h-32"));

if (failures > 0) {
  console.error(`\n✗ ${failures} embed/video unification assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ embed/video unification assertions passed.");
