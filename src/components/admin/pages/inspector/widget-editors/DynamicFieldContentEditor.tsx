"use client";

/**
 * DynamicFieldContentEditor — Phase 6Y
 *
 * Inspector content editor for the `dynamicField` atomic widget.
 *
 * Author-editable props:
 *   - `fallbackText` — shown when no resolved value is injected at render time.
 *
 * The `value` prop is injected by the server-side binding resolver and is NOT
 * shown here. The binding itself is managed via `DynamicFieldBindingPanel`,
 * which wraps the generic `WidgetPropBindingPanel` (propPath="value").
 *
 * All display strings come from `he.ts`.
 */

import type { DynamicFieldWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";
import type { ActiveEntryContext } from "../bindings/WidgetPropBindingPanel";
import { DynamicFieldBindingPanel } from "./DynamicFieldBindingPanel";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.dynamicField;

type Props = {
  props: DynamicFieldWidgetProps;
  onChange: (next: Partial<DynamicFieldWidgetProps>) => void;
  /** Required for the binding panel. Optional so the editor works without it. */
  pageId?: string;
  widgetId?: string;
  pageSlug?: string;
  activeEntryContext?: ActiveEntryContext;
};

export function DynamicFieldContentEditor({
  props,
  onChange,
  pageId,
  widgetId,
  pageSlug,
  activeEntryContext,
}: Props) {
  return (
    <div className="grid gap-3">
      <p className="text-[11px] leading-5 text-slate-400">{t.description}</p>

      <Field label={t.fallbackText}>
        <input
          type="text"
          value={props.fallbackText ?? ""}
          onChange={(e) => onChange({ fallbackText: e.target.value })}
          className={inputClass}
        />
      </Field>

      {pageId && widgetId ? (
        <DynamicFieldBindingPanel
          pageId={pageId}
          widgetId={widgetId}
          pageSlug={pageSlug}
          activeEntryContext={activeEntryContext}
        />
      ) : null}
    </div>
  );
}
