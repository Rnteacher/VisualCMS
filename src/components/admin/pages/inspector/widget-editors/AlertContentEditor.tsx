"use client";

import type { AlertWidgetProps } from "@/lib/grid-cms/schema";
import {
  ALERT_VARIANTS,
  normalizeAlertVariant,
  setAlertOptions,
} from "@/lib/grid-cms/alert-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const alertT = he.admin.pages.detail.structuredEditor.widgetEditor.alert;

type Props = {
  props: AlertWidgetProps;
  onChange: (next: Partial<AlertWidgetProps>) => void;
};

export function AlertContentEditor({ props, onChange }: Props) {
  const variant = normalizeAlertVariant(props.variant);

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{alertT.description}</p>

      <Field label={alertT.variantLabel}>
        <select
          value={variant}
          onChange={(e) =>
            onChange(setAlertOptions(props, { variant: normalizeAlertVariant(e.target.value) }))
          }
          className={inputClass}
          dir="rtl"
        >
          {ALERT_VARIANTS.map((v) => (
            <option key={v} value={v}>
              {alertT.variantOptions[v]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={alertT.titleLabel}>
        <input
          type="text"
          value={props.title ?? ""}
          onChange={(e) => onChange(setAlertOptions(props, { title: e.target.value }))}
          className={inputClass}
          dir="rtl"
        />
      </Field>

      <Field label={alertT.textLabel}>
        <textarea
          value={props.text ?? ""}
          onChange={(e) => onChange(setAlertOptions(props, { text: e.target.value }))}
          className={inputClass}
          dir="rtl"
          rows={3}
        />
      </Field>

      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={props.showIcon !== false}
          onChange={(e) => onChange(setAlertOptions(props, { showIcon: e.target.checked }))}
        />
        {alertT.showIconLabel}
      </label>
    </div>
  );
}
