"use client";

/**
 * WidgetPlacementEditor — number inputs for col / row / colSpan / rowSpan.
 *
 * Edits the desktop breakpoint placement only (for now).
 * min/max attributes come from the widget registry constraints.
 * All UI labels are sourced from he.ts — no Hebrew is hard-coded here.
 *
 * The parent is responsible for calling updateWidgetPlacement so that
 * clamping rules and state ownership stay in one place.
 */

import type { WidgetPlacement, WidgetType } from "@/lib/grid-cms/schema";
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Shorthand alias
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.structuredEditor.placementEditor;

// ---------------------------------------------------------------------------
// Shared styles (mirrors WidgetPropsEditor for visual consistency)
// ---------------------------------------------------------------------------

const inputClass =
  "w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

// ---------------------------------------------------------------------------
// Shared field wrapper
// ---------------------------------------------------------------------------

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type Props = {
  /** The widget whose placement is being edited (passed for future use). */
  widgetId: string;
  /** Current desktop placement, or null if none has been written yet. */
  placement: WidgetPlacement | null;
  /** Used to look up registry constraints and fallback defaults. */
  widgetType: WidgetType;
  onChange: (nextPlacement: Partial<Omit<WidgetPlacement, "widgetId">>) => void;
};

export function WidgetPlacementEditor({
  widgetId: _widgetId,
  placement,
  widgetType,
  onChange,
}: Props) {
  const { constraints, defaultPlacement } = widgetRegistry[widgetType];

  // Fall back to registry defaults when no placement has been saved yet.
  const col = placement?.col ?? defaultPlacement.col;
  const row = placement?.row ?? defaultPlacement.row;
  const colSpan = placement?.colSpan ?? defaultPlacement.colSpan;
  const rowSpan = placement?.rowSpan ?? defaultPlacement.rowSpan;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.desktopOnlyNote}</p>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={t.col}>
          <input
            dir="ltr"
            type="number"
            min={1}
            max={12}
            value={col}
            onChange={(e) =>
              onChange({ col: parseInt(e.target.value, 10) || 1 })
            }
            className={inputClass}
          />
        </Field>

        <Field label={t.row}>
          <input
            dir="ltr"
            type="number"
            min={1}
            value={row}
            onChange={(e) =>
              onChange({ row: parseInt(e.target.value, 10) || 1 })
            }
            className={inputClass}
          />
        </Field>

        <Field label={t.colSpan}>
          <input
            dir="ltr"
            type="number"
            min={constraints.minColSpan}
            max={constraints.maxColSpan}
            value={colSpan}
            onChange={(e) =>
              onChange({
                colSpan:
                  parseInt(e.target.value, 10) || constraints.minColSpan,
              })
            }
            className={inputClass}
          />
        </Field>

        <Field label={t.rowSpan}>
          <input
            dir="ltr"
            type="number"
            min={constraints.minRowSpan}
            max={constraints.maxRowSpan}
            value={rowSpan}
            onChange={(e) =>
              onChange({
                rowSpan:
                  parseInt(e.target.value, 10) || constraints.minRowSpan,
              })
            }
            className={inputClass}
          />
        </Field>
      </div>
    </div>
  );
}
