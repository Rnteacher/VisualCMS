/**
 * logo-strip-utils.ts — pure helpers for the `logoStrip` leaf widget (X7O-B).
 *
 * A Logo Strip is a flat list of logo items rendered as a row or a small grid.
 * It is NOT a Design Unit and NOT a Container Widget — it holds no nested layouts
 * and never stores raw RGL keys.
 *
 * Rules (enforced here, asserted in logo-strip.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - `mediaAssetId` is preferred; raw `imageUrl`/`href` are accepted only when
 *     they are safe http/https (unsafe schemes are dropped to undefined).
 *   - Strings are coerced and length-capped. At most MAX_LOGO_STRIP_ITEMS items.
 *   - Display options fall back to safe defaults.
 */

import type {
  LogoStripAlign,
  LogoStripColumns,
  LogoStripItem,
  LogoStripLayout,
  LogoStripLogoSize,
  LogoStripWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const LOGO_STRIP_LAYOUTS = ["row", "grid"] as const;
export const LOGO_STRIP_COLUMNS = [3, 4, 5, 6] as const;
export const LOGO_STRIP_SIZES = ["sm", "md", "lg"] as const;
export const LOGO_STRIP_ALIGNS = ["start", "center", "end"] as const;

/** Hard cap on the number of logos in one strip. */
export const MAX_LOGO_STRIP_ITEMS = 24;

const MAX_NAME_LENGTH = 80;
const MAX_URL_LENGTH = 2000;

const DEFAULT_LAYOUT: LogoStripLayout = "row";
const DEFAULT_COLUMNS: LogoStripColumns = 4;
const DEFAULT_SIZE: LogoStripLogoSize = "md";
const DEFAULT_ALIGN: LogoStripAlign = "center";
const DEFAULT_ITEM_COUNT = 4;

export type NormalizedLogoStripProps = {
  items: LogoStripItem[];
  layout: LogoStripLayout;
  columns: LogoStripColumns;
  logoSize: LogoStripLogoSize;
  grayscale: boolean;
  showNames: boolean;
  align: LogoStripAlign;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genLogoStripItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `lg-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / sanitisation
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value.trim();
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeMediaAssetId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Returns a safe http/https URL, or undefined when unsafe/empty. Pure. */
export function safeLogoUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  // Strip whitespace/control tricks before testing the leading scheme.
  const compact = s.replace(/[\s -]/g, "").toLowerCase();
  if (/^(javascript|data|vbscript|file|blob):/.test(compact)) return undefined;
  if (/^https?:\/\//i.test(s)) return s.length > MAX_URL_LENGTH ? s.slice(0, MAX_URL_LENGTH) : s;
  return undefined;
}

function normalizeLayout(value: unknown): LogoStripLayout {
  return LOGO_STRIP_LAYOUTS.includes(value as LogoStripLayout)
    ? (value as LogoStripLayout)
    : DEFAULT_LAYOUT;
}

function normalizeColumns(value: unknown): LogoStripColumns {
  return LOGO_STRIP_COLUMNS.includes(value as LogoStripColumns)
    ? (value as LogoStripColumns)
    : DEFAULT_COLUMNS;
}

function normalizeSize(value: unknown): LogoStripLogoSize {
  return LOGO_STRIP_SIZES.includes(value as LogoStripLogoSize)
    ? (value as LogoStripLogoSize)
    : DEFAULT_SIZE;
}

function normalizeAlign(value: unknown): LogoStripAlign {
  return LOGO_STRIP_ALIGNS.includes(value as LogoStripAlign)
    ? (value as LogoStripAlign)
    : DEFAULT_ALIGN;
}

// ---------------------------------------------------------------------------
// Normalization (never mutates input)
// ---------------------------------------------------------------------------

export function normalizeLogoStripProps(props: unknown): NormalizedLogoStripProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<LogoStripWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: LogoStripItem[] = [];

  for (const entry of rawItems.slice(0, MAX_LOGO_STRIP_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<LogoStripItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genLogoStripItemId();
    seenIds.add(id);

    const imageUrl = safeLogoUrl(candidate.imageUrl);
    const href = safeLogoUrl(candidate.href);
    items.push({
      id,
      name: coerceString(candidate.name, MAX_NAME_LENGTH),
      mediaAssetId: normalizeMediaAssetId(candidate.mediaAssetId),
      ...(imageUrl ? { imageUrl } : {}),
      ...(href ? { href } : {}),
    });
  }

  return {
    items,
    layout: normalizeLayout(raw.layout),
    columns: normalizeColumns(raw.columns),
    logoSize: normalizeSize(raw.logoSize),
    grayscale: raw.grayscale === true,
    showNames: raw.showNames === true,
    align: normalizeAlign(raw.align),
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addLogoStripItem(
  props: LogoStripWidgetProps,
  mediaAssetId?: string,
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  if (normalized.items.length >= MAX_LOGO_STRIP_ITEMS) return normalized;
  return {
    ...normalized,
    items: [
      ...normalized.items,
      {
        id: genLogoStripItemId(),
        name: "",
        mediaAssetId: normalizeMediaAssetId(mediaAssetId),
      },
    ],
  };
}

export function removeLogoStripItem(
  props: LogoStripWidgetProps,
  itemId: string,
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function updateLogoStripItem(
  props: LogoStripWidgetProps,
  itemId: string,
  patch: { name?: string; mediaAssetId?: string | null; imageUrl?: string; href?: string },
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      const next: LogoStripItem = { ...item };
      if (patch.name !== undefined) next.name = coerceString(patch.name, MAX_NAME_LENGTH);
      if (patch.mediaAssetId !== undefined) next.mediaAssetId = normalizeMediaAssetId(patch.mediaAssetId);
      if (patch.imageUrl !== undefined) {
        const safe = safeLogoUrl(patch.imageUrl);
        if (safe) next.imageUrl = safe;
        else delete next.imageUrl;
      }
      if (patch.href !== undefined) {
        const safe = safeLogoUrl(patch.href);
        if (safe) next.href = safe;
        else delete next.href;
      }
      return next;
    }),
  };
}

export function clearLogoStripItemImage(
  props: LogoStripWidgetProps,
  itemId: string,
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      const { imageUrl: _imageUrl, ...rest } = item;
      return { ...rest, mediaAssetId: null };
    }),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveLogoStripItem(
  props: LogoStripWidgetProps,
  index: number,
  delta: number,
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setLogoStripOption(
  props: LogoStripWidgetProps,
  patch: Partial<
    Pick<
      LogoStripWidgetProps,
      "layout" | "columns" | "logoSize" | "grayscale" | "showNames" | "align"
    >
  >,
): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  return {
    ...normalized,
    ...(patch.layout !== undefined ? { layout: normalizeLayout(patch.layout) } : {}),
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
    ...(patch.logoSize !== undefined ? { logoSize: normalizeSize(patch.logoSize) } : {}),
    ...(patch.grayscale !== undefined ? { grayscale: patch.grayscale === true } : {}),
    ...(patch.showNames !== undefined ? { showNames: patch.showNames === true } : {}),
    ...(patch.align !== undefined ? { align: normalizeAlign(patch.align) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function cloneLogoStripItemsWithNewIds(items: LogoStripItem[]): LogoStripItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genLogoStripItemId(),
  }));
}

export function deepCloneLogoStripProps(props: unknown): LogoStripWidgetProps {
  const normalized = normalizeLogoStripProps(props);
  return { ...normalized, items: cloneLogoStripItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget so each instance gets fresh ids)
// ---------------------------------------------------------------------------

export function createDefaultLogoStripProps(): LogoStripWidgetProps {
  return {
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genLogoStripItemId(),
      name: "",
      mediaAssetId: null,
    })),
    layout: DEFAULT_LAYOUT,
    columns: DEFAULT_COLUMNS,
    logoSize: DEFAULT_SIZE,
    grayscale: false,
    showNames: false,
    align: DEFAULT_ALIGN,
  };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helpers (static literals only).
// ---------------------------------------------------------------------------

export function getLogoStripColumnsClass(columns: LogoStripColumns): string {
  switch (columns) {
    case 3:
      return "grid-cols-2 sm:grid-cols-3";
    case 5:
      return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";
    case 6:
      return "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6";
    case 4:
    default:
      return "grid-cols-2 sm:grid-cols-4";
  }
}

export function getLogoStripSizeClass(size: LogoStripLogoSize): string {
  switch (size) {
    case "sm":
      return "h-8";
    case "lg":
      return "h-16";
    case "md":
    default:
      return "h-12";
  }
}

export function getLogoStripJustifyClass(align: LogoStripAlign): string {
  switch (align) {
    case "start":
      return "justify-start";
    case "end":
      return "justify-end";
    case "center":
    default:
      return "justify-center";
  }
}
