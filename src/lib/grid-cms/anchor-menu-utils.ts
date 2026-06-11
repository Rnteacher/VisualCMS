/**
 * anchor-menu-utils.ts - pure helpers for the `anchorMenu` leaf widget (X7O-F).
 *
 * Anchor Menu is a manual internal navigation list. It does not scan the page,
 * does not store external URLs, and public rendering emits only href="#id".
 */

import type {
  AnchorMenuItem,
  AnchorMenuLayout,
  AnchorMenuStyle,
  AnchorMenuWidgetProps,
} from "./schema";
import { normalizeSectionAnchorId } from "./section-style";

export const ANCHOR_MENU_LAYOUTS = ["vertical", "horizontal"] as const;
export const ANCHOR_MENU_STYLES = ["plain", "pills", "boxed"] as const;

export const MAX_ANCHOR_MENU_ITEMS = 12;

const MAX_ANCHOR_MENU_TITLE_LENGTH = 160;
const MAX_ANCHOR_MENU_LABEL_LENGTH = 120;
const DEFAULT_LAYOUT: AnchorMenuLayout = "vertical";
const DEFAULT_STYLE: AnchorMenuStyle = "plain";
const DEFAULT_ITEM_COUNT = 3;

export type NormalizedAnchorMenuProps = {
  title?: string;
  items: AnchorMenuItem[];
  layout: AnchorMenuLayout;
  style: AnchorMenuStyle;
};

let idCounter = 0;
export function genAnchorMenuItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `am-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeLayout(value: unknown): AnchorMenuLayout {
  return ANCHOR_MENU_LAYOUTS.includes(value as AnchorMenuLayout)
    ? (value as AnchorMenuLayout)
    : DEFAULT_LAYOUT;
}

function normalizeStyle(value: unknown): AnchorMenuStyle {
  return ANCHOR_MENU_STYLES.includes(value as AnchorMenuStyle)
    ? (value as AnchorMenuStyle)
    : DEFAULT_STYLE;
}

function normalizeItem(
  value: unknown,
  seenIds: Set<string>,
): AnchorMenuItem {
  const raw =
    typeof value === "object" && value !== null
      ? (value as Partial<AnchorMenuItem>)
      : {};
  const rawId = typeof raw.id === "string" ? raw.id : "";
  const id = rawId && !seenIds.has(rawId) ? rawId : genAnchorMenuItemId();
  seenIds.add(id);
  return {
    id,
    label: coerceString(raw.label, MAX_ANCHOR_MENU_LABEL_LENGTH),
    anchorId: normalizeSectionAnchorId(raw.anchorId) ?? "",
  };
}

export function normalizeAnchorMenuProps(
  props: unknown,
): NormalizedAnchorMenuProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<AnchorMenuWidgetProps>)
      : {};
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items = rawItems
    .slice(0, MAX_ANCHOR_MENU_ITEMS)
    .map((item) => normalizeItem(item, seenIds));
  const title = coerceString(raw.title, MAX_ANCHOR_MENU_TITLE_LENGTH);

  return {
    ...(title ? { title } : {}),
    items,
    layout: normalizeLayout(raw.layout),
    style: normalizeStyle(raw.style),
  };
}

export function getRenderableAnchorMenuItems(
  props: unknown,
): AnchorMenuItem[] {
  return normalizeAnchorMenuProps(props).items.filter(
    (item) => item.label.trim() && item.anchorId,
  );
}

export function addAnchorMenuItem(
  props: AnchorMenuWidgetProps,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  if (normalized.items.length >= MAX_ANCHOR_MENU_ITEMS) return normalized;
  return {
    ...normalized,
    items: [
      ...normalized.items,
      { id: genAnchorMenuItemId(), label: "", anchorId: "" },
    ],
  };
}

export function removeAnchorMenuItem(
  props: AnchorMenuWidgetProps,
  itemId: string,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  return {
    ...normalized,
    items: normalized.items.filter((item) => item.id !== itemId),
  };
}

export function updateAnchorMenuItem(
  props: AnchorMenuWidgetProps,
  itemId: string,
  patch: Partial<Pick<AnchorMenuItem, "label" | "anchorId">>,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      return {
        ...item,
        ...(patch.label !== undefined
          ? { label: coerceString(patch.label, MAX_ANCHOR_MENU_LABEL_LENGTH) }
          : {}),
        ...(patch.anchorId !== undefined
          ? { anchorId: normalizeSectionAnchorId(patch.anchorId) ?? "" }
          : {}),
      };
    }),
  };
}

export function moveAnchorMenuItem(
  props: AnchorMenuWidgetProps,
  index: number,
  delta: number,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setAnchorMenuOptions(
  props: AnchorMenuWidgetProps,
  patch: Partial<Pick<AnchorMenuWidgetProps, "title" | "layout" | "style">>,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  const title =
    patch.title !== undefined
      ? coerceString(patch.title, MAX_ANCHOR_MENU_TITLE_LENGTH)
      : normalized.title ?? "";
  return {
    ...normalized,
    ...(title ? { title } : { title: undefined }),
    ...(patch.layout !== undefined
      ? { layout: normalizeLayout(patch.layout) }
      : {}),
    ...(patch.style !== undefined ? { style: normalizeStyle(patch.style) } : {}),
  };
}

export function deepCloneAnchorMenuProps(
  props: unknown,
): AnchorMenuWidgetProps {
  const normalized = normalizeAnchorMenuProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => ({
      ...item,
      id: genAnchorMenuItemId(),
    })),
  };
}

export function createDefaultAnchorMenuProps(): AnchorMenuWidgetProps {
  return {
    title: "",
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genAnchorMenuItemId(),
      label: "",
      anchorId: "",
    })),
    layout: DEFAULT_LAYOUT,
    style: DEFAULT_STYLE,
  };
}
