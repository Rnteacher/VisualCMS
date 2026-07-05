"use client";

/**
 * WidgetContextMenu — E5 canvas right-click menu.
 *
 * Presentation + wiring over the pure `getWidgetContextMenu` action model: a
 * fixed-position menu at the cursor, grouped with separators, that closes on
 * outside-click / Escape / scroll. Each item dispatches one `ContextMenuAction`;
 * the editor maps it to the section transform. No model logic here.
 */

import { useEffect, useRef } from "react";
import { he } from "@/lib/i18n/he";
import {
  getWidgetContextMenu,
  type ContextMenuAction,
} from "@/lib/grid-cms/editor-context-menu";

const t = he.admin.pages.detail.visualEditor.contextMenu;

const LABELS: Record<ContextMenuAction, string> = {
  editText: t.editText,
  duplicate: t.duplicate,
  makeOverlay: t.makeOverlay,
  detachOverlay: t.detachOverlay,
  bringForward: t.bringForward,
  sendBackward: t.sendBackward,
  delete: t.delete,
};

type Props = {
  widgetType: string;
  isOverlay: boolean;
  /** Viewport coordinates of the click. */
  x: number;
  y: number;
  onAction: (action: ContextMenuAction) => void;
  onClose: () => void;
};

export function WidgetContextMenu({ widgetType, isOverlay, x, y, onAction, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const items = getWidgetContextMenu(widgetType, isOverlay);

  useEffect(() => {
    function onDocPointer(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDocPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onClose, true);
    return () => {
      document.removeEventListener("mousedown", onDocPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onClose, true);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      dir="rtl"
      data-widget-context-menu
      data-no-drag
      style={{ top: y, left: x }}
      className="fixed z-50 min-w-[160px] overflow-hidden rounded-md border border-zinc-200 bg-white py-1 text-sm shadow-lg"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, i) => {
        const prevGroup = i > 0 ? items[i - 1].group : item.group;
        const showSeparator = item.group !== prevGroup;
        return (
          <div key={item.action}>
            {showSeparator ? <div className="my-1 h-px bg-zinc-100" /> : null}
            <button
              type="button"
              // Phase A: act on pointerdown for the same reliability reason as the
              // floating toolbar (no dependence on a `click` that can be lost).
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAction(item.action);
              }}
              className={`block w-full px-3 py-1.5 text-start transition-colors ${
                item.danger
                  ? "text-red-600 hover:bg-red-50"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {LABELS[item.action]}
            </button>
          </div>
        );
      })}
    </div>
  );
}
