"use client";

/**
 * FormContainerContentEditor — inspector Content tab for the Form v2
 * `formContainer` widget. Mirrors the single-panel FrameContentEditor: it shows
 * the (read-only) form identity and an "edit content" button that enters the
 * focused nested editor for the form body, where fields + copy are arranged.
 */

import { normalizeFormContainerProps, type FormContainerWidgetProps } from "@/lib/grid-cms/form-v2";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.formContainer;

type Props = {
  props: FormContainerWidgetProps;
  onChange: (next: Partial<FormContainerWidgetProps>) => void;
  /** Host container widget id — used to enter the focused nested editor. */
  widgetId: string;
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
};

export function FormContainerContentEditor({ props, widgetId, onEnterNestedPanelEdit }: Props) {
  const normalized = normalizeFormContainerProps(props);
  const panel = normalized.panels[0];

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.formIdLabel}>
        <input value={normalized.formId} readOnly dir="ltr" className={inputClass} />
      </Field>
      <p className="text-[11px] leading-4 text-zinc-400">{t.formIdHelper}</p>

      <button
        type="button"
        onClick={() => onEnterNestedPanelEdit?.(widgetId, panel.id)}
        className="rounded-md border border-indigo-300 bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
      >
        {t.editContent}
      </button>
    </div>
  );
}
