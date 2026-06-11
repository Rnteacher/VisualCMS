/**
 * list-utils.ts - pure helpers for the `list` leaf widget (X7O-F).
 *
 * A List is a semantic plain-text list. It is NOT a Design Unit and NOT a
 * Container Widget: no nested lists, links, rich text, markdown, raw HTML, or
 * arbitrary icons.
 */

import type {
  ListDensity,
  ListItem,
  ListKind,
  ListMarkerTone,
  ListWidgetProps,
} from "./schema";

export const LIST_KINDS = ["unordered", "ordered", "check"] as const;
export const LIST_DENSITIES = ["compact", "normal", "spacious"] as const;
export const LIST_MARKER_TONES = [
  "default",
  "brand",
  "success",
  "warning",
  "muted",
] as const;

export const MAX_LIST_ITEMS = 20;

const MAX_LIST_ITEM_TEXT_LENGTH = 500;
const DEFAULT_KIND: ListKind = "unordered";
const DEFAULT_DENSITY: ListDensity = "normal";
const DEFAULT_MARKER_TONE: ListMarkerTone = "default";
const DEFAULT_ITEM_COUNT = 4;

export type NormalizedListProps = {
  items: ListItem[];
  kind: ListKind;
  density: ListDensity;
  markerTone: ListMarkerTone;
};

let idCounter = 0;
export function genListItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `li-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeKind(value: unknown): ListKind {
  return LIST_KINDS.includes(value as ListKind)
    ? (value as ListKind)
    : DEFAULT_KIND;
}

function normalizeDensity(value: unknown): ListDensity {
  return LIST_DENSITIES.includes(value as ListDensity)
    ? (value as ListDensity)
    : DEFAULT_DENSITY;
}

function normalizeMarkerTone(value: unknown): ListMarkerTone {
  return LIST_MARKER_TONES.includes(value as ListMarkerTone)
    ? (value as ListMarkerTone)
    : DEFAULT_MARKER_TONE;
}

export function normalizeListProps(props: unknown): NormalizedListProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<ListWidgetProps>)
      : {};
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: ListItem[] = [];

  for (const entry of rawItems.slice(0, MAX_LIST_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<ListItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genListItemId();
    seenIds.add(id);
    items.push({
      id,
      text: coerceString(candidate.text, MAX_LIST_ITEM_TEXT_LENGTH),
    });
  }

  return {
    items,
    kind: normalizeKind(raw.kind),
    density: normalizeDensity(raw.density),
    markerTone: normalizeMarkerTone(raw.markerTone),
  };
}

export function addListItem(props: ListWidgetProps): ListWidgetProps {
  const normalized = normalizeListProps(props);
  if (normalized.items.length >= MAX_LIST_ITEMS) return normalized;
  return {
    ...normalized,
    items: [...normalized.items, { id: genListItemId(), text: "" }],
  };
}

export function removeListItem(
  props: ListWidgetProps,
  itemId: string,
): ListWidgetProps {
  const normalized = normalizeListProps(props);
  return {
    ...normalized,
    items: normalized.items.filter((item) => item.id !== itemId),
  };
}

export function updateListItem(
  props: ListWidgetProps,
  itemId: string,
  text: string,
): ListWidgetProps {
  const normalized = normalizeListProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) =>
      item.id === itemId
        ? { ...item, text: coerceString(text, MAX_LIST_ITEM_TEXT_LENGTH) }
        : item,
    ),
  };
}

export function moveListItem(
  props: ListWidgetProps,
  index: number,
  delta: number,
): ListWidgetProps {
  const normalized = normalizeListProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setListOptions(
  props: ListWidgetProps,
  patch: Partial<Pick<ListWidgetProps, "kind" | "density" | "markerTone">>,
): ListWidgetProps {
  const normalized = normalizeListProps(props);
  return {
    ...normalized,
    ...(patch.kind !== undefined ? { kind: normalizeKind(patch.kind) } : {}),
    ...(patch.density !== undefined
      ? { density: normalizeDensity(patch.density) }
      : {}),
    ...(patch.markerTone !== undefined
      ? { markerTone: normalizeMarkerTone(patch.markerTone) }
      : {}),
  };
}

export function deepCloneListProps(props: unknown): ListWidgetProps {
  const normalized = normalizeListProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => ({
      ...item,
      id: genListItemId(),
    })),
  };
}

export function createDefaultListProps(): ListWidgetProps {
  return {
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genListItemId(),
      text: "",
    })),
    kind: DEFAULT_KIND,
    density: DEFAULT_DENSITY,
    markerTone: DEFAULT_MARKER_TONE,
  };
}
