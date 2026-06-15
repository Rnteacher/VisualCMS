/**
 * section-background-image.assertions — B1 (full-bleed section background image)
 *
 * Run: npx tsx src/lib/grid-cms/section-background-image.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  clampSectionOverlay,
  getSectionBackgroundImageStyle,
  getSectionBackgroundVideoUrl,
  getSectionGradientStyle,
  getSectionGradientClassName,
  getSectionKenBurnsClassName,
  SECTION_OVERLAY_MAX,
} from "./section-style";
import { SectionRenderer } from "./renderer/SectionRenderer";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("section background image (B1) assertions");

// --- clampSectionOverlay ----------------------------------------------------
check("overlay non-number → 0", clampSectionOverlay("x") === 0 && clampSectionOverlay(undefined) === 0);
check("overlay negative → 0", clampSectionOverlay(-1) === 0);
check("overlay in range preserved", clampSectionOverlay(0.4) === 0.4);
check("overlay above max clamped", clampSectionOverlay(5) === SECTION_OVERLAY_MAX);

// --- getSectionBackgroundImageStyle -----------------------------------------
check("no image → undefined", getSectionBackgroundImageStyle({}) === undefined);
check("blank image → undefined", getSectionBackgroundImageStyle({ backgroundImage: "  " }) === undefined);
check("unsafe url → undefined", getSectionBackgroundImageStyle({ backgroundImage: "javascript:alert(1)" }) === undefined);
check("protocol-relative url rejected", getSectionBackgroundImageStyle({ backgroundImage: "//evil/x.png" }) === undefined);
{
  const style = getSectionBackgroundImageStyle({ backgroundImage: "/media/abc" })!;
  check("relative url → cover/center", style.backgroundSize === "cover" && style.backgroundPosition === "center");
  check("no-overlay image is a single url() layer", style.backgroundImage === 'url("/media/abc")');
  const overlayed = getSectionBackgroundImageStyle({ backgroundImage: "https://x.test/p.jpg", backgroundOverlay: 0.5 })!;
  check("overlay layers a dark gradient over the image", overlayed.backgroundImage.startsWith("linear-gradient(rgba(0,0,0,0.5)") && overlayed.backgroundImage.includes('url("https://x.test/p.jpg")'));
}

// --- render -----------------------------------------------------------------
function section(extra: object): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md", ...extra } as never,
    widgets: [{ id: "w1", type: "text", props: { text: "Hi" } }] as never,
    layouts: { desktop: [{ widgetId: "w1", col: 1, row: 1, colSpan: 4, rowSpan: 1 }] } as never,
  };
}
function render(s: GridSection): string {
  return renderToStaticMarkup(createElement(SectionRenderer, { section: s }));
}

{
  const html = render(section({ backgroundImage: "/media/hero" }));
  check("section with bg image renders cover background-image inline", html.includes("background-image:url(&quot;/media/hero&quot;)") || html.includes('background-image:url("/media/hero")'));
  check("section bg image renders background-size:cover", html.includes("background-size:cover"));

  const overlay = render(section({ backgroundImage: "/media/hero", backgroundOverlay: 0.4 }));
  check("section bg image with overlay renders a gradient layer", overlay.includes("linear-gradient(rgba(0,0,0,0.4)"));

  const none = render(section({}));
  check("section without bg image renders no background-image", !none.includes("background-image"));
}

// --- background video (B1) --------------------------------------------------
check("video url sanitised (unsafe → empty)", getSectionBackgroundVideoUrl({ backgroundVideo: "javascript:x" }) === "");
check("video url relative/http(s) accepted", getSectionBackgroundVideoUrl({ backgroundVideo: "/media/v" }) === "/media/v");
{
  const html = render(section({ backgroundVideo: "/media/clip.mp4" }));
  check("video section renders a <video> layer", html.includes('class="vc-section-video"') && html.includes('src="/media/clip.mp4"'));
  // React 19 keeps autoPlay/playsInline camelCased in markup; browsers parse attrs
  // case-insensitively, so check case-insensitively.
  const hl = html.toLowerCase();
  check("video is muted/loop/autoplay/playsInline (zero-JS native)", hl.includes("autoplay") && hl.includes("muted") && hl.includes("loop") && hl.includes("playsinline"));
  check("video section content sits above (vc-section-content)", html.includes("vc-section-content"));
  check("video section is position:relative", html.includes("position:relative"));

  const posterHtml = render(section({ backgroundVideo: "/media/clip.mp4", backgroundImage: "/media/poster.jpg" }));
  check("background image becomes the video poster", posterHtml.includes('poster="/media/poster.jpg"'));
  check("with video, image is NOT also a CSS background", !/background-image:url\(&quot;\/media\/poster\.jpg/.test(posterHtml) && !posterHtml.includes('background-image:url("/media/poster.jpg")'));

  const overlayHtml = render(section({ backgroundVideo: "/media/clip.mp4", backgroundOverlay: 0.3 }));
  check("video overlay layer rendered when overlay set", overlayHtml.includes("vc-section-video-overlay") && overlayHtml.includes("rgba(0,0,0,0.3)"));

  const noVideo = render(section({ backgroundImage: "/media/x.jpg" }));
  check("no video → no <video> layer", !noVideo.includes("vc-section-video"));
}
{
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css hides the bg video under reduced-motion", /prefers-reduced-motion[\s\S]*vc-section-video[\s\S]*display:\s*none/.test(css) || css.includes(".vc-section-video {\n    display: none;"));
}

// --- section gradient background (B1) ---------------------------------------
const grad2 = {
  type: "linear" as const,
  angle: 135,
  stops: [
    { color: { kind: "custom" as const, hex: "#2563eb" } },
    { color: { kind: "custom" as const, hex: "#f97316" } },
  ],
};
check("gradient style emits linear-gradient background-image", getSectionGradientStyle({ backgroundGradient: grad2 })?.backgroundImage?.startsWith("linear-gradient(") === true);
check("no gradient → undefined style", getSectionGradientStyle({}) === undefined);
check("animated gradient → vc-gradient-animated class", getSectionGradientClassName({ backgroundGradient: { ...grad2, animated: true } }) === "vc-gradient-animated");
check("non-animated gradient → no class", getSectionGradientClassName({ backgroundGradient: grad2 }) === "");
{
  const html = render(section({ backgroundGradient: grad2 }));
  check("section renders the gradient as background-image", html.includes("background-image:linear-gradient("));
  const animated = render(section({ backgroundGradient: { ...grad2, animated: true } }));
  check("animated section gradient adds vc-gradient-animated class", animated.includes("vc-gradient-animated"));
  // Precedence: an image/video suppresses the gradient.
  const withImage = render(section({ backgroundGradient: grad2, backgroundImage: "/media/x.jpg" }));
  check("gradient suppressed when an image is set (image wins)", !withImage.includes("background-image:linear-gradient("));
  const withVideo = render(section({ backgroundGradient: grad2, backgroundVideo: "/media/x.mp4" }));
  check("gradient suppressed when a video is set (video wins)", !withVideo.includes("background-image:linear-gradient("));
}

// A 3-stop section gradient (now authorable in the editor) renders all 3 colours.
{
  const grad3 = {
    type: "linear" as const,
    angle: 90,
    stops: [
      { color: { kind: "custom" as const, hex: "#111111" } },
      { color: { kind: "custom" as const, hex: "#888888" } },
      { color: { kind: "custom" as const, hex: "#ffffff" } },
    ],
  };
  const style = getSectionGradientStyle({ backgroundGradient: grad3 });
  check("3-stop gradient style includes all three stop colours", (() => {
    const css = style?.backgroundImage ?? "";
    return css.includes("#111111") && css.includes("#888888") && css.includes("#ffffff");
  })());
  const html = render(section({ backgroundGradient: grad3 }));
  check("section renders a 3-stop gradient with the middle colour", html.includes("#888888") && html.includes("linear-gradient("));
}

// A radial section gradient renders as radial-gradient (angle ignored).
{
  const radial = {
    type: "radial" as const,
    angle: 123,
    stops: [
      { color: { kind: "custom" as const, hex: "#0a0a0a" } },
      { color: { kind: "custom" as const, hex: "#fafafa" } },
    ],
  };
  check("radial gradient style emits radial-gradient(circle", getSectionGradientStyle({ backgroundGradient: radial })?.backgroundImage?.startsWith("radial-gradient(circle") === true);
  const html = render(section({ backgroundGradient: radial }));
  check("section renders a radial gradient background (no linear-gradient)", html.includes("radial-gradient(circle") && !html.includes("linear-gradient("));
}

// --- Ken Burns on the background image (M3) --------------------------------
check("kenBurns class only with both flag + image", (() => {
  return (
    getSectionKenBurnsClassName({ backgroundKenBurns: true, backgroundImage: "/media/x.jpg" }) === "vc-section-kenburns" &&
    getSectionKenBurnsClassName({ backgroundKenBurns: true }) === "" &&
    getSectionKenBurnsClassName({ backgroundImage: "/media/x.jpg" }) === ""
  );
})());
check("kenBurns dropped for an unsafe image url", getSectionKenBurnsClassName({ backgroundKenBurns: true, backgroundImage: "javascript:x" }) === "");
{
  const kb = render(section({ backgroundImage: "/media/hero", backgroundKenBurns: true }));
  check("kenBurns section adds vc-section-kenburns + keeps cover (zero-JS, no script)", kb.includes("vc-section-kenburns") && kb.includes("background-size:cover") && !kb.includes("<script"));
  const noKb = render(section({ backgroundImage: "/media/hero" }));
  check("no kenBurns flag → no class", !noKb.includes("vc-section-kenburns"));
  // A video covers the image, so Ken Burns (an image effect) must not apply.
  const withVideo = render(section({ backgroundImage: "/media/hero", backgroundKenBurns: true, backgroundVideo: "/media/c.mp4" }));
  check("kenBurns suppressed when a video covers the image", !withVideo.includes("vc-section-kenburns"));

  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css vc-section-kenburns animates background-position only (cover-safe)", /\.vc-section-kenburns\s*{[\s\S]*animation:\s*vc-kenburns/.test(css) && /@keyframes vc-kenburns[\s\S]*background-position/.test(css) && !/@keyframes vc-kenburns[\s\S]*background-size/.test(css));
  check("globals.css disables kenBurns under reduced-motion", /prefers-reduced-motion[\s\S]*vc-section-kenburns[\s\S]*animation:\s*none/.test(css));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} section background-image assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ section background image (B1) assertions passed.");
