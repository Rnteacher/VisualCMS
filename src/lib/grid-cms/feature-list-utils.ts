/**
 * feature-list-utils.ts — pure helpers for the `featureList` leaf widget (X7O-C).
 *
 * A Feature List is a flat list/grid of benefit/principle items (title + optional
 * text + optional icon). It is NOT a Design Unit and NOT a Container Widget — it
 * holds no nested layouts, no media, and never stores raw RGL keys.
 *
 * Rules (enforced here, asserted in feature-list.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - Icons come ONLY from the curated allowlist; unknown ids drop to undefined.
 *   - Strings are coerced and length-capped. At most MAX_FEATURE_LIST_ITEMS items.
 *   - Display options fall back to safe defaults.
 */

import { isIconName } from "./foundation-widgets";
import type {
  FeatureListColumns,
  FeatureListIconStyle,
  FeatureListItem,
  FeatureListLayout,
  FeatureListWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const FEATURE_LIST_LAYOUTS = ["list", "grid"] as const;
export const FEATURE_LIST_COLUMNS = [1, 2, 3] as const;
export const FEATURE_LIST_ICON_STYLES = ["none", "icon", "number", "check"] as const;
export const FEATURE_LIST_ALIGNS = ["start", "center"] as const;

/** Hard cap on the number of features in one widget. */
export const MAX_FEATURE_LIST_ITEMS = 12;

const MAX_TITLE_LENGTH = 160;
const MAX_TEXT_LENGTH = 600;

const DEFAULT_LAYOUT: FeatureListLayout = "grid";
const DEFAULT_COLUMNS: FeatureListColumns = 3;
const DEFAULT_ICON_STYLE: FeatureListIconStyle = "check";
const DEFAULT_ALIGN: "start" | "center" = "start";
const DEFAULT_ITEM_COUNT = 3;

export type FeatureListAlign = "start" | "center";

export type NormalizedFeatureListProps = {
  items: FeatureListItem[];
  layout: FeatureListLayout;
  columns: FeatureListColumns;
  iconStyle: FeatureListIconStyle;
  align: FeatureListAlign;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genFeatureItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `ft-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value;
  return s.length > max ? s.slice(0, max) : s;
}

/** Returns a valid curated icon id, or undefined for unknown/missing ids. */
function normalizeIcon(value: unknown): string | undefined {
  return isIconName(value) ? (value as string) : undefined;
}

function normalizeLayout(value: unknown): FeatureListLayout {
  return FEATURE_LIST_LAYOUTS.includes(value as FeatureListLayout)
    ? (value as FeatureListLayout)
    : DEFAULT_LAYOUT;
}

function normalizeColumns(value: unknown): FeatureListColumns {
  return FEATURE_LIST_COLUMNS.includes(value as FeatureListColumns)
    ? (value as FeatureListColumns)
    : DEFAULT_COLUMNS;
}

function normalizeIconStyle(value: unknown): FeatureListIconStyle {
  return FEATURE_LIST_ICON_STYLES.includes(value as FeatureListIconStyle)
    ? (value as FeatureListIconStyle)
    : DEFAULT_ICON_STYLE;
}

function normalizeAlign(value: unknown): FeatureListAlign {
  return FEATURE_LIST_ALIGNS.includes(value as FeatureListAlign)
    ? (value as FeatureListAlign)
    : DEFAULT_ALIGN;
}

export function normalizeFeatureListProps(props: unknown): NormalizedFeatureListProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<FeatureListWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: FeatureListItem[] = [];

  for (const entry of rawItems.slice(0, MAX_FEATURE_LIST_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<FeatureListItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genFeatureItemId();
    seenIds.add(id);

    const text = coerceString(candidate.text, MAX_TEXT_LENGTH);
    const icon = normalizeIcon(candidate.icon);
    items.push({
      id,
      title: coerceString(candidate.title, MAX_TITLE_LENGTH),
      ...(text ? { text } : {}),
      ...(icon ? { icon } : {}),
    });
  }

  return {
    items,
    layout: normalizeLayout(raw.layout),
    columns: normalizeColumns(raw.columns),
    iconStyle: normalizeIconStyle(raw.iconStyle),
    align: normalizeAlign(raw.align),
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addFeatureItem(props: FeatureListWidgetProps): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  if (normalized.items.length >= MAX_FEATURE_LIST_ITEMS) return normalized;
  return {
    ...normalized,
    items: [...normalized.items, { id: genFeatureItemId(), title: "" }],
  };
}

export function removeFeatureItem(
  props: FeatureListWidgetProps,
  itemId: string,
): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function updateFeatureItem(
  props: FeatureListWidgetProps,
  itemId: string,
  patch: { title?: string; text?: string; icon?: string | null },
): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      const next: FeatureListItem = { ...item };
      if (patch.title !== undefined) next.title = coerceString(patch.title, MAX_TITLE_LENGTH);
      if (patch.text !== undefined) {
        const v = coerceString(patch.text, MAX_TEXT_LENGTH);
        if (v) next.text = v;
        else delete next.text;
      }
      if (patch.icon !== undefined) {
        const v = normalizeIcon(patch.icon);
        if (v) next.icon = v;
        else delete next.icon;
      }
      return next;
    }),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveFeatureItem(
  props: FeatureListWidgetProps,
  index: number,
  delta: number,
): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setFeatureListOption(
  props: FeatureListWidgetProps,
  patch: Partial<
    Pick<FeatureListWidgetProps, "layout" | "columns" | "iconStyle" | "align">
  >,
): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  return {
    ...normalized,
    ...(patch.layout !== undefined ? { layout: normalizeLayout(patch.layout) } : {}),
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
    ...(patch.iconStyle !== undefined ? { iconStyle: normalizeIconStyle(patch.iconStyle) } : {}),
    ...(patch.align !== undefined ? { align: normalizeAlign(patch.align) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function cloneFeatureItemsWithNewIds(items: FeatureListItem[]): FeatureListItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genFeatureItemId(),
  }));
}

export function deepCloneFeatureListProps(props: unknown): FeatureListWidgetProps {
  const normalized = normalizeFeatureListProps(props);
  return { ...normalized, items: cloneFeatureItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget so each instance gets fresh ids)
// ---------------------------------------------------------------------------

export function createDefaultFeatureListProps(): FeatureListWidgetProps {
  return {
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genFeatureItemId(),
      title: "",
    })),
    layout: DEFAULT_LAYOUT,
    columns: DEFAULT_COLUMNS,
    iconStyle: DEFAULT_ICON_STYLE,
    align: DEFAULT_ALIGN,
  };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helpers (static literals only).
// ---------------------------------------------------------------------------

export function getFeatureListColumnsClass(columns: FeatureListColumns): string {
  switch (columns) {
    case 1:
      return "grid-cols-1";
    case 2:
      return "grid-cols-1 sm:grid-cols-2";
    case 3:
    default:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  }
}
