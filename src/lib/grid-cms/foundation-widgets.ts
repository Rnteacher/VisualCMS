import type {
  DividerWidgetProps,
  IconWidgetProps,
} from "./schema";

export const DIVIDER_ORIENTATIONS = ["horizontal", "vertical"] as const;
export const DIVIDER_THICKNESSES = ["thin", "medium", "thick"] as const;
export const DIVIDER_STYLES = ["solid", "dashed", "dotted"] as const;
export const FOUNDATION_TONES = ["muted", "text", "primary", "accent"] as const;

/**
 * X7K-Fix — Spacer sizing is now frame-driven.
 *
 * The Spacer no longer has a token `size` prop controlling its height. Its
 * vertical space is determined by the widget's grid frame (rowSpan), which the
 * author resizes directly in the visual editor. To turn a rowSpan into real
 * public vertical space WITHOUT storing pixel heights in props and WITHOUT the
 * public renderer depending on RGL, the public renderer multiplies the placement
 * rowSpan by this neutral row unit. The value mirrors the desktop editor row
 * height so the editor frame and the published spacing read consistently.
 */
export const SPACER_PUBLIC_ROW_HEIGHT_PX = 56;

/**
 * Pure helper — vertical space (px) a spacer should occupy for a given grid
 * rowSpan. Defensive against missing/invalid rowSpan (falls back to one row).
 * No props, no RGL, no stored pixels.
 */
export function getSpacerMinHeightPx(rowSpan: number | undefined): number {
  const span =
    typeof rowSpan === "number" && Number.isFinite(rowSpan) && rowSpan >= 1
      ? Math.floor(rowSpan)
      : 1;
  return span * SPACER_PUBLIC_ROW_HEIGHT_PX;
}

/**
 * Curated icon allowlist (ids). These map to a single installed icon library
 * (`lucide-react`) through `icon-registry`. Only ids in this list are valid;
 * arbitrary names fall back to a safe default. No raw SVG/HTML/path data, no
 * SVG upload, no second icon library, no remote loading.
 *
 * Brand icons (instagram/facebook/youtube/linkedin) are intentionally omitted:
 * they are not available in the installed lucide-react version, and the
 * X7K-Fix constraints forbid importing a second library to obtain them.
 */
export const ICON_NAMES = [
  "arrowRight",
  "arrowLeft",
  "check",
  "plus",
  "externalLink",
  "mail",
  "phone",
  "mapPin",
  "play",
  "star",
  "heart",
  "users",
  "lightbulb",
  "bookOpen",
  "image",
  "calendar",
  "home",
  "menu",
  "search",
  "chevronDown",
  "chevronUp",
  "chevronRight",
  "chevronLeft",
  "globe",
] as const;

export const ICON_SIZES = ["sm", "md", "lg", "xl"] as const;

/** Optional grouping for picker UX; not security-relevant. */
export type IconCategory = "navigation" | "action" | "communication" | "media" | "general";

export const DIVIDER_ORIENTATION_DEFAULT = "horizontal" as const;

export type DividerOrientation = (typeof DIVIDER_ORIENTATIONS)[number];
export type DividerThickness = (typeof DIVIDER_THICKNESSES)[number];
export type DividerStyle = (typeof DIVIDER_STYLES)[number];
export type FoundationTone = (typeof FOUNDATION_TONES)[number];
export type IconName = (typeof ICON_NAMES)[number];
export type IconSize = (typeof ICON_SIZES)[number];

/** Safe default used whenever an icon id is missing/invalid. */
export const DEFAULT_ICON_NAME: IconName = "star";

function includes<const T extends readonly string[]>(
  values: T,
  value: unknown,
): value is T[number] {
  return typeof value === "string" && values.includes(value);
}

/** Type guard for the curated icon allowlist. */
export function isIconName(value: unknown): value is IconName {
  return includes(ICON_NAMES, value);
}

export function normalizeDividerProps(
  props: DividerWidgetProps,
): Required<Pick<
  DividerWidgetProps,
  "orientation" | "thickness" | "style" | "tone" | "decorative"
>> & {
  label: string;
} {
  return {
    orientation: includes(DIVIDER_ORIENTATIONS, props.orientation)
      ? props.orientation
      : "horizontal",
    thickness: includes(DIVIDER_THICKNESSES, props.thickness)
      ? props.thickness
      : "thin",
    style: includes(DIVIDER_STYLES, props.style) ? props.style : "solid",
    tone: includes(FOUNDATION_TONES, props.tone) ? props.tone : "muted",
    label: typeof props.label === "string" ? props.label.trim() : "",
    decorative: props.decorative !== false,
  };
}

export function normalizeIconProps(props: IconWidgetProps): {
  icon: IconName;
  size: IconSize;
  tone: FoundationTone;
  decorative: boolean;
  label: string;
} {
  const icon = includes(ICON_NAMES, props.icon) ? props.icon : DEFAULT_ICON_NAME;
  return {
    icon,
    size: includes(ICON_SIZES, props.size) ? props.size : "md",
    tone: includes(FOUNDATION_TONES, props.tone) ? props.tone : "primary",
    decorative: props.decorative !== false,
    label: typeof props.label === "string" ? props.label.trim() : "",
  };
}
