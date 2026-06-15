import type { IconWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeIconProps } from "@/lib/grid-cms/foundation-widgets";
import { IconSvg, getIconSvgChildren } from "../icon-svg";
import { he } from "@/lib/i18n/he";

const sizePx: Record<string, number> = {
  sm: 20,
  md: 28,
  lg: 40,
  xl: 56,
};

const toneColor: Record<string, string> = {
  muted: "var(--cms-color-muted-text, #64748b)",
  text: "var(--cms-color-text, #0f172a)",
  primary: "var(--cms-color-primary, #2563eb)",
  accent: "var(--cms-color-accent, #f97316)",
};

/**
 * Public Icon renderer (X7K-Fix; D1/P2 server-safe).
 *
 * Renders the selected icon as a plain inline `<svg>` from the baked, allowlisted
 * markup (`getIconSvgChildren` → `icon-svg-nodes.ts`) — NO client component / no
 * `lucide-react` in the public output, so the page is fully server-renderable and
 * statically exportable. The id is allowlisted and falls back safely to a default
 * icon. The icon inherits `currentColor`; tone maps to theme CSS variables; size
 * is allowlisted; decorative icons are `aria-hidden`, non-decorative icons expose
 * `role="img"` with an accessible label.
 */
export function IconWidget({ props }: { props: IconWidgetProps }) {
  const normalized = normalizeIconProps(props);
  const label =
    normalized.label ||
    he.admin.pages.detail.structuredEditor.widgetEditor.icon.iconOptions[
      normalized.icon
    ] ||
    he.admin.pages.detail.structuredEditor.widgetEditor.icon.genericAriaLabel;
  const iconSize = sizePx[normalized.size];

  return (
    <span
      className="inline-flex items-center justify-center"
      style={{ color: toneColor[normalized.tone] }}
    >
      <IconSvg
        markup={getIconSvgChildren(normalized.icon)}
        size={iconSize}
        strokeWidth={1.75}
        decorative={normalized.decorative}
        label={label}
      />
    </span>
  );
}
