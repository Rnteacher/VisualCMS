/**
 * editor-context-menu.ts — pure action model for the E5 canvas context menu.
 *
 * Right-clicking a widget opens a context menu; this module decides WHICH items
 * appear for a given widget (type + whether it's currently an overlay) and how
 * they group (separators). It composes the inline-text + overlay capabilities so
 * the menu stays in lockstep with the floating toolbar and C2 authoring. Pure.
 */

import { isInlineTextEditable } from "./editor-inline-text";

export type ContextMenuAction =
  | "editText"
  | "duplicate"
  | "makeOverlay"
  | "detachOverlay"
  | "bringForward"
  | "sendBackward"
  | "delete";

/** A menu entry: the action + its group (for separators) + danger styling. */
export type ContextMenuItem = {
  action: ContextMenuAction;
  group: number;
  danger?: boolean;
};

/**
 * The context-menu items for a widget. Group 0 = edit/duplicate; group 1 =
 * overlay authoring (C2); group 2 = delete. Overlay widgets expose z-order +
 * detach; flow widgets expose "make overlay".
 */
export function getWidgetContextMenu(widgetType: string, isOverlay: boolean): ContextMenuItem[] {
  const items: ContextMenuItem[] = [];

  if (isInlineTextEditable(widgetType)) items.push({ action: "editText", group: 0 });
  items.push({ action: "duplicate", group: 0 });

  if (isOverlay) {
    items.push({ action: "bringForward", group: 1 });
    items.push({ action: "sendBackward", group: 1 });
    items.push({ action: "detachOverlay", group: 1 });
  } else {
    items.push({ action: "makeOverlay", group: 1 });
  }

  items.push({ action: "delete", group: 2, danger: true });
  return items;
}
