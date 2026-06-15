"use client";

import type { FrameVariant, FrameWidgetProps } from "@/lib/grid-cms/schema";
import {
  FRAME_VARIANTS,
  normalizeFrameProps,
  setFrameVariant,
} from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const frameT = he.admin.pages.detail.structuredEditor.widgetEditor.frame;

type Props = {
  props: FrameWidgetProps;
  onChange: (next: Partial<FrameWidgetProps>) => void;
  /** Host container widget id — used to enter the focused nested editor. */
  widgetId: string;
  /** Enters the focused nested-panel editing scope for the frame's panel. */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
};

export function FrameContentEditor({
  props,
  onChange,
  widgetId,
  onEnterNestedPanelEdit,
}: Props) {
  const normalized = normalizeFrameProps(props);
  const panel = normalized.panels[0];

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{frameT.description}</p>

      <Field label={frameT.variantLabel}>
        <select
          value={normalized.variant}
          onChange={(e) =>
            onChange(setFrameVariant(normalized, e.target.value as FrameVariant))
          }
          className={inputClass}
        >
          {FRAME_VARIANTS.map((v) => (
            <option key={v} value={v}>
              {frameT.variants[v]}
            </option>
          ))}
        </select>
      </Field>

      <button
        type="button"
        onClick={() => onEnterNestedPanelEdit?.(widgetId, panel.id)}
        className="rounded-md border border-indigo-300 bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
      >
        {frameT.editContent}
      </button>
    </div>
  );
}
