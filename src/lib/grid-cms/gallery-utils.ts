/**
 * gallery-utils.ts — pure helpers for the `gallery` leaf media widget (X7M-B).
 *
 * A Gallery is a flat list of image media-asset references rendered as a
 * responsive grid (or a simple horizontal strip). It is NOT a Design Unit and
 * NOT a Container Widget — it holds no nested layouts and never stores raw RGL
 * keys. These helpers normalize, mutate (immutably), and deep-clone the model.
 *
 * Rules (enforced here, asserted in gallery-widgets.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - Only image media assets (referenced by `mediaAssetId`); invalid ids → null.
 *   - `alt`/`caption` are coerced to strings and length-capped.
 *   - Display options fall back to safe defaults.
 *   - At most MAX_GALLERY_ITEMS items.
 */

import type {
  GalleryAspectRatio,
  GalleryColumns,
  GalleryGap,
  GalleryItem,
  GalleryLayout,
  GalleryWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const GALLERY_LAYOUTS = ["grid", "strip"] as const;
export const GALLERY_COLUMNS = [2, 3, 4] as const;
export const GALLERY_GAPS = ["none", "sm", "md", "lg"] as const;
export const GALLERY_ASPECT_RATIOS = ["1:1", "4:3", "3:2", "16:9", "auto"] as const;

/** Hard cap on the number of images in one gallery. */
export const MAX_GALLERY_ITEMS = 36;

const MAX_ALT_LENGTH = 300;
const MAX_CAPTION_LENGTH = 300;

const DEFAULT_LAYOUT: GalleryLayout = "grid";
const DEFAULT_COLUMNS: GalleryColumns = 3;
const DEFAULT_GAP: GalleryGap = "md";
const DEFAULT_ASPECT: GalleryAspectRatio = "4:3";

/**
 * Fully-resolved gallery options (every display field present). The public
 * renderer + editor read this so they never have to re-apply defaults.
 */
export type NormalizedGalleryProps = {
  items: GalleryItem[];
  layout: GalleryLayout;
  columns: GalleryColumns;
  gap: GalleryGap;
  aspectRatio: GalleryAspectRatio;
  showCaptions: boolean;
};

// ---------------------------------------------------------------------------
// ID generation (unique within a process run; random suffix avoids clashes
// between an original and its deep clone)
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genGalleryItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `gi-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeMediaAssetId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeLayout(value: unknown): GalleryLayout {
  return GALLERY_LAYOUTS.includes(value as GalleryLayout)
    ? (value as GalleryLayout)
    : DEFAULT_LAYOUT;
}

function normalizeColumns(value: unknown): GalleryColumns {
  return GALLERY_COLUMNS.includes(value as GalleryColumns)
    ? (value as GalleryColumns)
    : DEFAULT_COLUMNS;
}

function normalizeGap(value: unknown): GalleryGap {
  return GALLERY_GAPS.includes(value as GalleryGap)
    ? (value as GalleryGap)
    : DEFAULT_GAP;
}

function normalizeAspectRatio(value: unknown): GalleryAspectRatio {
  return GALLERY_ASPECT_RATIOS.includes(value as GalleryAspectRatio)
    ? (value as GalleryAspectRatio)
    : DEFAULT_ASPECT;
}

/**
 * Normalizes full Gallery props. Pure; safe on malformed/unknown input.
 * Repairs item ids (unique + stable), drops invalid media ids to null, caps
 * alt/caption, clamps the item count, and falls back display options.
 */
export function normalizeGalleryProps(props: unknown): NormalizedGalleryProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<GalleryWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: GalleryItem[] = [];

  for (const entry of rawItems.slice(0, MAX_GALLERY_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<GalleryItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genGalleryItemId();
    seenIds.add(id);

    items.push({
      id,
      mediaAssetId: normalizeMediaAssetId(candidate.mediaAssetId),
      alt: coerceString(candidate.alt, MAX_ALT_LENGTH),
      caption: coerceString(candidate.caption, MAX_CAPTION_LENGTH),
    });
  }

  return {
    items,
    layout: normalizeLayout(raw.layout),
    columns: normalizeColumns(raw.columns),
    gap: normalizeGap(raw.gap),
    aspectRatio: normalizeAspectRatio(raw.aspectRatio),
    showCaptions: raw.showCaptions === true,
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; operate on GalleryWidgetProps, never mutate input)
// ---------------------------------------------------------------------------

export function addGalleryItem(
  props: GalleryWidgetProps,
  mediaAssetId: string,
): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  if (normalized.items.length >= MAX_GALLERY_ITEMS) return normalized;
  const id = normalizeMediaAssetId(mediaAssetId);
  return {
    ...normalized,
    items: [
      ...normalized.items,
      { id: genGalleryItemId(), mediaAssetId: id, alt: "", caption: "" },
    ],
  };
}

export function removeGalleryItem(
  props: GalleryWidgetProps,
  itemId: string,
): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function clearGalleryItems(props: GalleryWidgetProps): GalleryWidgetProps {
  return { ...normalizeGalleryProps(props), items: [] };
}

export function updateGalleryItem(
  props: GalleryWidgetProps,
  itemId: string,
  patch: { alt?: string; caption?: string },
): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            ...(patch.alt !== undefined
              ? { alt: coerceString(patch.alt, MAX_ALT_LENGTH) }
              : {}),
            ...(patch.caption !== undefined
              ? { caption: coerceString(patch.caption, MAX_CAPTION_LENGTH) }
              : {}),
          }
        : item,
    ),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveGalleryItem(
  props: GalleryWidgetProps,
  index: number,
  delta: number,
): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setGalleryOption(
  props: GalleryWidgetProps,
  patch: Partial<
    Pick<
      GalleryWidgetProps,
      "layout" | "columns" | "gap" | "aspectRatio" | "showCaptions"
    >
  >,
): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  return {
    ...normalized,
    ...(patch.layout !== undefined ? { layout: normalizeLayout(patch.layout) } : {}),
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
    ...(patch.gap !== undefined ? { gap: normalizeGap(patch.gap) } : {}),
    ...(patch.aspectRatio !== undefined
      ? { aspectRatio: normalizeAspectRatio(patch.aspectRatio) }
      : {}),
    ...(patch.showCaptions !== undefined
      ? { showCaptions: patch.showCaptions === true }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (used when duplicating a Gallery widget or inserting it via a
// section pattern). Regenerates item ids; preserves mediaAssetId/alt/caption
// and all display options. Never duplicates the media assets themselves.
// ---------------------------------------------------------------------------

export function cloneGalleryItemsWithNewIds(items: GalleryItem[]): GalleryItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genGalleryItemId(),
  }));
}

export function deepCloneGalleryProps(props: unknown): GalleryWidgetProps {
  const normalized = normalizeGalleryProps(props);
  return { ...normalized, items: cloneGalleryItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helpers (static literals only — no class string
// is ever built from raw prop values, so Tailwind can always generate them).
// ---------------------------------------------------------------------------

export function getGalleryColumnsClass(columns: GalleryColumns): string {
  switch (columns) {
    case 2:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2";
    case 4:
      return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
    case 3:
    default:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  }
}

export function getGalleryGapClass(gap: GalleryGap): string {
  switch (gap) {
    case "none":
      return "gap-0";
    case "sm":
      return "gap-2";
    case "lg":
      return "gap-6";
    case "md":
    default:
      return "gap-4";
  }
}

export function getGalleryAspectClass(aspectRatio: GalleryAspectRatio): string {
  switch (aspectRatio) {
    case "1:1":
      return "aspect-square";
    case "3:2":
      return "aspect-[3/2]";
    case "16:9":
      return "aspect-video";
    case "auto":
      return "";
    case "4:3":
    default:
      return "aspect-[4/3]";
  }
}
