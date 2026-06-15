/**
 * icon-svg.tsx — server-safe inline-SVG icon rendering for PUBLIC widgets
 * (Decision D1 / Phase P2).
 *
 * Renders the curated icons as a plain `<svg>` from baked markup
 * (`icon-svg-nodes.ts`) — NO `lucide-react`, no client component — so the public
 * output is fully server-renderable (and statically exportable). The lucide
 * components remain in `icon-registry.ts` for the ADMIN editor only.
 *
 * The inner markup comes from our own allowlist (not user input), so
 * `dangerouslySetInnerHTML` here is trusted.
 */

import { ICON_SVG_NODES, SOCIAL_ICON_SVG_NODES } from "../icon-svg-nodes";
import { isIconName, DEFAULT_ICON_NAME } from "../foundation-widgets";
import type { SocialLinkPlatform } from "../schema";

/** Inner SVG markup for an icon id (safe fallback to the default icon). */
export function getIconSvgChildren(id: string | undefined): string {
  const name = isIconName(id) ? id : DEFAULT_ICON_NAME;
  return ICON_SVG_NODES[name];
}

/** Inner SVG markup for a social platform (safe fallback to website/globe). */
export function getSocialIconSvgChildren(platform: string): string {
  return (
    SOCIAL_ICON_SVG_NODES[platform as SocialLinkPlatform] ??
    SOCIAL_ICON_SVG_NODES.website
  );
}

export function IconSvg({
  markup,
  size,
  strokeWidth = 2,
  decorative = true,
  label,
  className,
  style,
}: {
  /** Inner SVG markup from `getIconSvgChildren` / `getSocialIconSvgChildren`. */
  markup: string;
  size: number;
  strokeWidth?: number;
  decorative?: boolean;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
