import type { IconWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeIconProps } from "@/lib/grid-cms/foundation-widgets";
import { getIconEntry } from "@/lib/grid-cms/icon-registry";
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
 * Public Icon renderer (X7K-Fix).
 *
 * Renders the selected icon as a real component from the single installed icon
 * library (`lucide-react`), resolved through the curated registry. The id is
 * allowlisted and falls back safely to a default icon. There is no raw SVG/HTML
 * path here: the SVG is produced entirely by the library component. The icon
 * inherits `currentColor`; tone maps to theme CSS variables; size is
 * allowlisted; decorative icons are `aria-hidden`, non-decorative icons expose
 * `role="img"` with an accessible label.
 */
export function IconWidget({ props }: { props: IconWidgetProps }) {
  const normalized = normalizeIconProps(props);
  const { Icon } = getIconEntry(normalized.icon);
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
      <Icon
        width={iconSize}
        height={iconSize}
        strokeWidth={1.75}
        color="currentColor"
        aria-hidden={normalized.decorative ? true : undefined}
        role={normalized.decorative ? undefined : "img"}
        aria-label={normalized.decorative ? undefined : label}
      />
    </span>
  );
}
