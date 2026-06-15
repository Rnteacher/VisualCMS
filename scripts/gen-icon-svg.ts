/* Codegen: bake lucide icon inner-SVG markup into a static, server-safe map.
 * Run from project root: npx tsx scripts/gen-icon-svg.ts
 * Writes src/lib/grid-cms/icon-svg-nodes.ts (lucide is used ONLY here, not at runtime). */
import { writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ICON_REGISTRY, SOCIAL_PLATFORM_ICONS } from "@/lib/grid-cms/icon-registry";

function innerSvg(Icon: unknown): string {
  const html = renderToStaticMarkup(createElement(Icon as never, { width: 24, height: 24 }));
  const m = html.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  if (!m) throw new Error("no svg inner for " + html.slice(0, 60));
  return m[1].trim();
}

const iconLines: string[] = [];
for (const [id, entry] of Object.entries(ICON_REGISTRY)) {
  iconLines.push(`  ${JSON.stringify(id)}: ${JSON.stringify(innerSvg(entry.Icon))},`);
}
const socialLines: string[] = [];
for (const [platform, Icon] of Object.entries(SOCIAL_PLATFORM_ICONS)) {
  socialLines.push(`  ${JSON.stringify(platform)}: ${JSON.stringify(innerSvg(Icon))},`);
}

const out = `/**
 * icon-svg-nodes.ts — GENERATED (do not edit by hand).
 *
 * Inner SVG markup for the curated icon allowlist + social platforms, baked from
 * \`lucide-react\` at build time so PUBLIC widget renderers can emit inline
 * \`<svg>\` server-side with NO client component / no lucide in the public output
 * (Decision D1). Regenerate with: npx tsx scripts/gen-icon-svg.ts
 *
 * Source of truth for ids: icon-registry (lucide). The markup is trusted (our
 * allowlist, not user input).
 */

import type { IconName } from "./foundation-widgets";
import type { SocialLinkPlatform } from "./schema";

export const ICON_SVG_NODES: Record<IconName, string> = {
${iconLines.join("\n")}
};

export const SOCIAL_ICON_SVG_NODES: Record<SocialLinkPlatform, string> = {
${socialLines.join("\n")}
};
`;

writeFileSync("src/lib/grid-cms/icon-svg-nodes.ts", out, "utf8");
console.log(`wrote icon-svg-nodes.ts: ${iconLines.length} icons, ${socialLines.length} social`);
