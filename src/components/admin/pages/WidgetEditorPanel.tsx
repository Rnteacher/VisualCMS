"use client";

/**
 * WidgetEditorPanel — renders one widget row inside the structured editor list.
 *
 * Responsibilities:
 *   - Display the numbered row header (widget label + expand/collapse + remove).
 *   - Conditionally render the expanded panel: WidgetPropsEditor followed by
 *     WidgetPlacementEditor.
 *
 * State is owned by the parent (StructuredLayoutEditor).
 * All mutation callbacks are passed in as props.
 * All labels are sourced from he.ts — no Hebrew is hard-coded here.
 */

import type { WidgetInstance, WidgetPlacement } from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import { WidgetPropsEditor } from "./WidgetPropsEditor";
import { WidgetPlacementEditor } from "./WidgetPlacementEditor";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Shorthand alias
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.structuredEditor;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  /** The widget instance to render. */
  widget: WidgetInstance;
  /** 0-based position in the section's widget list; displayed as index + 1. */
  index: number;
  /** Whether the props/placement panel is currently open. */
  isExpanded: boolean;
  /** Current desktop placement, or null when none has been saved yet. */
  desktopPlacement: WidgetPlacement | null;
  /** Pre-resolved Hebrew label for this widget type. */
  widgetLabel: string;
  /** Toggle the expanded state for this widget. */
  onToggleExpanded: () => void;
  /** Remove this widget from the layout. */
  onRemove: () => void;
  /** Called when any widget prop changes. */
  onPropsChange: (nextProps: WidgetPartialProps) => void;
  /** Called when any placement field changes (desktop only for now). */
  onPlacementChange: (
    nextPlacement: Partial<Omit<WidgetPlacement, "widgetId">>,
  ) => void;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function WidgetEditorPanel({
  widget,
  index,
  isExpanded,
  desktopPlacement,
  widgetLabel,
  onToggleExpanded,
  onRemove,
  onPropsChange,
  onPlacementChange,
}: Props) {
  return (
    <li className="rounded-md border border-zinc-200 bg-zinc-50">
      {/* ---------------------------------------------------------------- */}
      {/* Row header                                                        */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-zinc-200 text-xs font-semibold text-zinc-600">
            {index + 1}
          </span>
          <span className="text-sm font-medium text-zinc-900">
            {widgetLabel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Expand / collapse */}
          <button
            type="button"
            onClick={onToggleExpanded}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
          >
            {isExpanded
              ? t.widgetEditor.collapseLabel
              : t.widgetEditor.expandLabel}
          </button>

          {/* Remove */}
          <button
            type="button"
            onClick={onRemove}
            className="text-xs font-medium text-red-600 hover:text-red-800 hover:underline"
          >
            {t.removeWidget}
          </button>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Expanded panel: props + placement                                 */}
      {/* ---------------------------------------------------------------- */}
      {isExpanded ? (
        <div className="space-y-5 border-t border-zinc-200 bg-white px-4 py-4">
          {/* Props */}
          <WidgetPropsEditor widget={widget} onChange={onPropsChange} />

          {/* Placement */}
          <div className="border-t border-zinc-100 pt-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {t.placementEditor.title}
            </p>
            <WidgetPlacementEditor
              widgetId={widget.id}
              widgetType={widget.type}
              placement={desktopPlacement}
              onChange={onPlacementChange}
            />
          </div>
        </div>
      ) : null}
    </li>
  );
}
