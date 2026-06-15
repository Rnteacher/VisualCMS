/**
 * icon-svg.assertions — Decision D1 / Phase P2 (server-safe inline icons)
 *
 * Run: npx tsx src/lib/grid-cms/icon-svg.assertions.ts
 *
 * Proves the PUBLIC renderers emit inline SVG (no lucide / no client component),
 * so the public output is fully server-renderable + statically exportable.
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IconSvg, getIconSvgChildren, getSocialIconSvgChildren } from "./renderer/icon-svg";
import { IconWidget } from "./renderer/widgets/IconWidget";
import { ButtonWidget } from "./renderer/widgets/ButtonWidget";
import { SocialLinksWidget } from "./renderer/widgets/SocialLinksWidget";
import { ICON_NAMES, DEFAULT_ICON_NAME } from "./foundation-widgets";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("server-safe inline icons (D1/P2) assertions");

// --- getIconSvgChildren -----------------------------------------------------
check("every allowlisted icon has baked markup", ICON_NAMES.every((n) => getIconSvgChildren(n).length > 0));
check("invalid id falls back to the default icon", getIconSvgChildren("totally-bogus") === getIconSvgChildren(DEFAULT_ICON_NAME));
check("undefined id falls back safely", getIconSvgChildren(undefined).length > 0);
check("social: known platform resolves", getSocialIconSvgChildren("instagram").length > 0);
check("social: unknown platform falls back to website", getSocialIconSvgChildren("bogus") === getSocialIconSvgChildren("website"));

// --- IconSvg renders a plain svg --------------------------------------------
{
  const html = renderToStaticMarkup(createElement(IconSvg, { markup: getIconSvgChildren("check"), size: 18 }));
  check("renders an <svg>", html.startsWith("<svg") && html.includes("viewBox=\"0 0 24 24\""));
  check("uses currentColor stroke", html.includes('stroke="currentColor"'));
  check("decorative by default → aria-hidden", html.includes("aria-hidden"));
  check("embeds the baked path markup", html.includes("<path"));
  check("carries NO lucide class", !html.includes("lucide"));
  const labeled = renderToStaticMarkup(createElement(IconSvg, { markup: getIconSvgChildren("star"), size: 24, decorative: false, label: "Star" }));
  check("non-decorative → role=img + aria-label", labeled.includes('role="img"') && labeled.includes('aria-label="Star"'));
}

// --- public widgets render framework-free inline SVG ------------------------
{
  const icon = renderToStaticMarkup(createElement(IconWidget, { props: { icon: "arrowRight" } as never }));
  check("IconWidget → inline svg, no lucide", icon.includes("<svg") && !icon.includes("lucide"));

  const button = renderToStaticMarkup(createElement(ButtonWidget, { props: { label: "Go", href: "/x", icon: "arrowRight", iconPosition: "end" } as never }));
  check("ButtonWidget with icon → inline svg, no lucide", button.includes("<svg") && !button.includes("lucide"));

  const social = renderToStaticMarkup(
    createElement(SocialLinksWidget, { props: { links: [{ platform: "instagram", href: "https://x.test" }] } as never }),
  );
  check("SocialLinksWidget → inline svg, no lucide", social.includes("<svg") && !social.includes("lucide"));
}

// --- source guard: public renderers must NOT import lucide / icon-registry ---
{
  const publicRenderers = [
    "IconWidget",
    "ButtonWidget",
    "FeatureListWidget",
    "TimelineWidget",
    "NavWidget",
    "SocialLinksWidget",
  ];
  // Match actual import statements (not doc-comment mentions).
  const importsLucide = (src: string) => /import[^;]*from\s+["']lucide-react["']/.test(src);
  const importsRegistry = (src: string) => /import[^;]*from\s+["'][^"']*icon-registry["']/.test(src);
  for (const w of publicRenderers) {
    const src = readFileSync(`src/lib/grid-cms/renderer/widgets/${w}.tsx`, "utf8");
    check(`${w} does not import lucide-react`, !importsLucide(src));
    check(`${w} does not import icon-registry`, !importsRegistry(src));
  }
  const iconSvgSrc = readFileSync("src/lib/grid-cms/renderer/icon-svg.tsx", "utf8");
  check("icon-svg.tsx itself does not import lucide", !importsLucide(iconSvgSrc));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} icon-svg assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ server-safe inline icons (D1/P2) assertions passed.");
