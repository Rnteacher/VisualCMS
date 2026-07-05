"use client";

/**
 * FormFieldContentEditor — inspector Content tab for a Form v2 `formField`.
 *
 * Edits the field's kind, machine key, label, and (for choice kinds) options.
 * All writes go through `normalizeFormFieldProps` so the stored props are always
 * valid (slugged key, options only on choice kinds, etc.).
 */

import {
  FORM_FIELD_KINDS,
  isOptionFieldKind,
  normalizeFormFieldProps,
  type FormFieldKind,
  type FormFieldOption,
  type FormFieldWidgetProps,
} from "@/lib/grid-cms/form-v2";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.formField;

type Props = {
  props: FormFieldWidgetProps;
  onChange: (next: Partial<FormFieldWidgetProps>) => void;
};

export function FormFieldContentEditor({ props, onChange }: Props) {
  const current = normalizeFormFieldProps(props);
  const isOptionKind = isOptionFieldKind(current.fieldType);

  // Emit the full normalized field so the merge always clears keys that no
  // longer apply (e.g. options when switching away from a choice kind).
  function emit(patch: Partial<FormFieldWidgetProps>) {
    const next = normalizeFormFieldProps({ ...current, ...patch });
    onChange({
      fieldType: next.fieldType,
      key: next.key,
      label: next.label,
      placeholder: next.placeholder,
      required: next.required ?? false,
      helpText: next.helpText,
      options: next.options,
    });
  }

  const options: FormFieldOption[] = current.options ?? [];
  function setOption(index: number, patch: Partial<FormFieldOption>) {
    emit({ options: options.map((o, i) => (i === index ? { ...o, ...patch } : o)) });
  }
  function addOption() {
    emit({ options: [...options, { id: "", label: "", value: "" }] });
  }
  function removeOption(index: number) {
    emit({ options: options.filter((_, i) => i !== index) });
  }

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.fieldTypeLabel}>
        <select
          value={current.fieldType}
          onChange={(e) => emit({ fieldType: e.target.value as FormFieldKind })}
          className={inputClass}
        >
          {FORM_FIELD_KINDS.map((k) => (
            <option key={k} value={k}>
              {t.fieldTypeOptions[k]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t.labelLabel}>
        <input value={current.label} onChange={(e) => emit({ label: e.target.value })} className={inputClass} />
      </Field>

      <Field label={t.keyLabel}>
        <input value={current.key} onChange={(e) => emit({ key: e.target.value })} dir="ltr" className={inputClass} />
      </Field>
      <p className="text-[11px] leading-4 text-zinc-400">{t.keyHelper}</p>

      {current.fieldType !== "submit" && current.fieldType !== "hidden" ? (
        <>
          <Field label={t.placeholderLabel}>
            <input value={current.placeholder ?? ""} onChange={(e) => emit({ placeholder: e.target.value })} className={inputClass} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600">
            <input type="checkbox" checked={current.required === true} onChange={(e) => emit({ required: e.target.checked })} className="h-4 w-4 accent-indigo-600" />
            {t.requiredLabel}
          </label>
          <Field label={t.helpTextLabel}>
            <input value={current.helpText ?? ""} onChange={(e) => emit({ helpText: e.target.value })} className={inputClass} />
          </Field>
        </>
      ) : null}

      {isOptionKind ? (
        <div className="grid gap-2 rounded-md border border-zinc-200 p-2">
          <p className="text-xs font-semibold text-zinc-600">{t.optionsLabel}</p>
          {options.map((o, i) => (
            <div key={o.id || i} className="flex items-center gap-1.5">
              <input
                value={o.label}
                placeholder={t.optionLabelPlaceholder}
                onChange={(e) => setOption(i, { label: e.target.value })}
                className={inputClass}
              />
              <input
                value={o.value}
                placeholder={t.optionValuePlaceholder}
                dir="ltr"
                onChange={(e) => setOption(i, { value: e.target.value })}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => removeOption(i)}
                className="shrink-0 rounded border border-zinc-200 px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100"
              >
                {t.removeOption}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addOption}
            className="justify-self-start rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            {t.addOption}
          </button>
        </div>
      ) : null}
    </div>
  );
}
