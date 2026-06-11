/**
 * SocialLinksWidget — public renderer for the `socialLinks` leaf widget (X7O-A).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a row/column/grid of curated
 * social/contact links. Platforms come from a fixed allowlist; each maps to a
 * generic allowlisted lucide icon (this lucide build ships no brand icons). No
 * arbitrary SVG, no raw HTML, no external scripts.
 *
 * hrefs are sanitised per-platform in `resolveSocialLinks`. A link with an
 * unsafe/invalid href renders as a NON-clickable placeholder (icon + label),
 * never as an `<a>` — so a malformed/hostile URL can never be followed.
 */

import type { SocialLinksWidgetProps } from "@/lib/grid-cms/schema";
import {
  getSocialLinksContainerClass,
  getSocialLinksIconSize,
  getSocialLinksSizeClass,
  normalizeSocialLinksProps,
  resolveSocialLinks,
} from "@/lib/grid-cms/social-links-utils";
import { getSocialPlatformIcon } from "@/lib/grid-cms/icon-registry";
import { he } from "@/lib/i18n/he";

const socialT = he.admin.pages.detail.structuredEditor.widgetEditor.socialLinks;

const itemBaseClass =
  "inline-flex items-center gap-2 rounded-md border border-[var(--cms-color-border,#e5e7eb)] " +
  "bg-[var(--cms-color-surface,#ffffff)] font-medium text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))] " +
  "no-underline transition-colors";

const itemLinkClass = `${itemBaseClass} hover:border-[var(--cms-color-primary,#4f46e5)] hover:text-[var(--cms-color-primary,#4f46e5)]`;
const itemPlaceholderClass = `${itemBaseClass} cursor-default opacity-60`;

export function SocialLinksWidget({ props }: { props: SocialLinksWidgetProps }) {
  const normalized = normalizeSocialLinksProps(props);
  const resolved = resolveSocialLinks(props);

  if (resolved.length === 0) return null;

  const containerClass = getSocialLinksContainerClass(
    normalized.layout,
    normalized.align,
  );
  const sizeClass = getSocialLinksSizeClass(normalized.size);
  const iconSize = getSocialLinksIconSize(normalized.size);

  return (
    <div data-widget="socialLinks" data-widget-type="socialLinks" className={containerClass}>
      {resolved.map((link) => {
        const Icon = getSocialPlatformIcon(link.platform);
        const name = link.label || socialT.platformNames[link.platform];
        const isExternal = link.safeHref?.startsWith("http");

        const content = (
          <>
            <Icon width={iconSize} height={iconSize} aria-hidden />
            {normalized.showLabels ? (
              <span>{name}</span>
            ) : (
              <span className="sr-only">{name}</span>
            )}
          </>
        );

        if (link.safeHref) {
          return (
            <a
              key={link.id}
              href={link.safeHref}
              className={`${itemLinkClass} ${sizeClass}`}
              {...(isExternal
                ? { target: "_blank", rel: "noopener noreferrer nofollow" }
                : {})}
            >
              {content}
            </a>
          );
        }

        // Unsafe/empty href → non-clickable placeholder, never an <a>.
        return (
          <span
            key={link.id}
            className={`${itemPlaceholderClass} ${sizeClass}`}
            aria-disabled="true"
          >
            {content}
          </span>
        );
      })}
    </div>
  );
}
