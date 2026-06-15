"use client";

import type { FormFieldType, FormMethod, FormWidgetProps } from "@/lib/grid-cms/schema";
import {
  FORM_FIELD_TYPES,
  FORM_METHODS,
  MAX_FORM_FIELDS,
  MAX_FORM_OPTIONS,
  MAX_FORM_STEPS,
  addFormField,
  addFormFieldOption,
  clampFormStep,
  fieldTypeHasOptions,
  moveFormField,
  normalizeFormProps,
  removeFormField,
  removeFormFieldOption,
  setFormFieldMap,
  setFormOption,
  updateFormField,
  updateFormFieldOption,
} from "@/lib/grid-cms/form-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.form;

type Props = {
  props: FormWidgetProps;
  onChange: (next: Partial<FormWidgetProps>) => void;
};

export function FormContentEditor({ props, onChange }: Props) {
  const n = normalizeFormProps(props);
  const atMax = n.fields.length >= MAX_FORM_FIELDS;

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      {/* Submit target */}
      <div className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
        <Field label={t.actionLabel}>
          <input
            type="text"
            value={n.action}
            onChange={(e) => onChange(setFormOption(n, { action: e.target.value }))}
            className={inputClass}
            dir="ltr"
            placeholder="https://... or /api/..."
          />
        </Field>
        <p className="text-[10.5px] leading-4 text-zinc-400">{t.actionHint}</p>

        <div className="grid gap-2 md:grid-cols-2">
          <Field label={t.methodLabel}>
            <select
              value={n.method}
              onChange={(e) => onChange(setFormOption(n, { method: e.target.value as FormMethod }))}
              className={inputClass}
            >
              {FORM_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t.methodOptions[m]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.submitLabelLabel}>
            <input
              type="text"
              value={n.submitLabel}
              onChange={(e) => onChange(setFormOption(n, { submitLabel: e.target.value }))}
              className={inputClass}
              placeholder={t.defaultSubmitLabel}
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
          <input
            type="checkbox"
            checked={n.honeypot}
            onChange={(e) => onChange(setFormOption(n, { honeypot: e.target.checked }))}
          />
          {t.honeypotToggle}
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
          <input
            type="checkbox"
            checked={n.netlify}
            onChange={(e) => onChange(setFormOption(n, { netlify: e.target.checked }))}
          />
          {t.netlifyToggle}
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
          <input
            type="checkbox"
            checked={n.multiStep}
            onChange={(e) => onChange(setFormOption(n, { multiStep: e.target.checked }))}
          />
          {t.multiStepToggle}
        </label>
        {n.multiStep ? (
          <p className="text-[10.5px] leading-4 text-zinc-400">{t.multiStepHint}</p>
        ) : null}

        {n.netlify ? (
          <Field label={t.formNameLabel}>
            <input
              type="text"
              value={n.formName}
              onChange={(e) => onChange(setFormOption(n, { formName: e.target.value }))}
              className={inputClass}
              dir="ltr"
              placeholder="contact"
            />
          </Field>
        ) : null}

        {/* F4 — first-party submission storage */}
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
          <input
            type="checkbox"
            checked={n.store}
            onChange={(e) => onChange(setFormOption(n, { store: e.target.checked }))}
          />
          {t.storeToggle}
        </label>
        {n.store ? <p className="text-[10.5px] leading-4 text-zinc-400">{t.storeHint}</p> : null}
      </div>

      {/* F4 — submission → content-entry mapping (only when storing) */}
      {n.store ? (
        <div className="grid gap-2 rounded-md border border-emerald-200 bg-emerald-50/40 p-2">
          <p className="text-[11.5px] font-semibold text-emerald-800">{t.mapSectionLabel}</p>
          <Field label={t.mapContentTypeLabel}>
            <input
              type="text"
              value={n.mapToContentType}
              onChange={(e) => onChange(setFormOption(n, { mapToContentType: e.target.value }))}
              className={inputClass}
              dir="ltr"
              placeholder="leads"
            />
          </Field>
          <p className="text-[10.5px] leading-4 text-zinc-400">{t.mapContentTypeHint}</p>

          {n.mapToContentType ? (
            <>
              <Field label={t.mapTitleFieldLabel}>
                <select
                  value={n.mapTitleField}
                  onChange={(e) => onChange(setFormOption(n, { mapTitleField: e.target.value }))}
                  className={inputClass}
                >
                  <option value="">{t.mapTitleNoneOption}</option>
                  {n.fields
                    .filter((f) => f.name)
                    .map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.label || f.name}
                      </option>
                    ))}
                </select>
              </Field>

              <p className="mt-1 text-[11px] font-semibold text-zinc-500">{t.mapFieldLabel}</p>
              {n.fields
                .filter((f) => f.name)
                .map((f) => (
                  <div key={f.id} className="grid grid-cols-[1fr_1fr] items-center gap-2">
                    <span className="truncate text-[11px] text-zinc-600">{f.label || f.name}</span>
                    <input
                      type="text"
                      value={n.fieldMap[f.name] ?? ""}
                      onChange={(e) => onChange(setFormFieldMap(n, f.name, e.target.value))}
                      className={inputClass}
                      dir="ltr"
                      placeholder={t.mapFieldNoneOption}
                    />
                  </div>
                ))}
            </>
          ) : null}
        </div>
      ) : null}

      {/* Fields */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{t.fieldsLabel}</p>

        {n.fields.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{t.emptyPlaceholder}</p>
        ) : null}

        {n.fields.map((field, index) => (
          <div key={field.id} className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveFormField(n, index, -1))}
                  disabled={index === 0}
                  title={t.moveUp}
                  aria-label={t.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveFormField(n, index, 1))}
                  disabled={index === n.fields.length - 1}
                  title={t.moveDown}
                  aria-label={t.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeFormField(n, field.id))}
                  title={t.removeField}
                  aria-label={t.removeField}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              <Field label={t.fieldTypeLabel}>
                <select
                  value={field.type}
                  onChange={(e) =>
                    onChange(updateFormField(n, field.id, { type: e.target.value as FormFieldType }))
                  }
                  className={inputClass}
                >
                  {FORM_FIELD_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {t.fieldTypeOptions[ft]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t.fieldLabelLabel}>
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => onChange(updateFormField(n, field.id, { label: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label={t.fieldNameLabel}>
                <input
                  type="text"
                  value={field.name}
                  onChange={(e) => onChange(updateFormField(n, field.id, { name: e.target.value }))}
                  className={inputClass}
                  dir="ltr"
                />
              </Field>
              <Field label={t.fieldPlaceholderLabel}>
                <input
                  type="text"
                  value={field.placeholder ?? ""}
                  onChange={(e) =>
                    onChange(updateFormField(n, field.id, { placeholder: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            {/* Select / radio options */}
            {fieldTypeHasOptions(field.type) ? (
              <div className="grid gap-1.5">
                <p className="text-[11px] font-semibold text-zinc-500">{t.optionsLabel}</p>
                {(field.options ?? []).map((opt, oIdx) => (
                  <div key={oIdx} className="flex items-center gap-1">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => onChange(updateFormFieldOption(n, field.id, oIdx, e.target.value))}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => onChange(removeFormFieldOption(n, field.id, oIdx))}
                      title={t.removeOption}
                      aria-label={t.removeOption}
                      className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] text-red-600 hover:bg-red-50"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {(field.options?.length ?? 0) < MAX_FORM_OPTIONS ? (
                  <button
                    type="button"
                    onClick={() => onChange(addFormFieldOption(n, field.id))}
                    className="self-start rounded border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    {t.addOption}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
                <input
                  type="checkbox"
                  checked={field.required === true}
                  onChange={(e) => onChange(updateFormField(n, field.id, { required: e.target.checked }))}
                />
                {t.requiredLabel}
              </label>
              {n.multiStep ? (
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                  {t.stepFieldLabel}
                  <select
                    value={clampFormStep(field.step)}
                    onChange={(e) =>
                      onChange(updateFormField(n, field.id, { step: Number(e.target.value) }))
                    }
                    className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-[11px]"
                  >
                    {Array.from({ length: MAX_FORM_STEPS }, (_, i) => i + 1).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>

            {/* F2 — conditional visibility */}
            <div className="grid gap-1.5 border-t border-zinc-200 pt-2">
              <p className="text-[11px] font-semibold text-zinc-500">{t.conditionLabel}</p>
              <div className="grid gap-2 md:grid-cols-2">
                <Field label={t.conditionFieldLabel}>
                  <select
                    value={field.visibleWhen?.field ?? ""}
                    onChange={(e) =>
                      onChange(
                        updateFormField(n, field.id, {
                          visibleWhen: { field: e.target.value, value: field.visibleWhen?.value ?? "" },
                        }),
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">{t.conditionNoneOption}</option>
                    {n.fields
                      .filter((f) => f.id !== field.id && f.name)
                      .map((f) => (
                        <option key={f.id} value={f.name}>
                          {f.label || f.name}
                        </option>
                      ))}
                  </select>
                </Field>
                {field.visibleWhen?.field ? (
                  <Field label={t.conditionValueLabel}>
                    <input
                      type="text"
                      value={field.visibleWhen?.value ?? ""}
                      onChange={(e) =>
                        onChange(
                          updateFormField(n, field.id, {
                            visibleWhen: { field: field.visibleWhen!.field, value: e.target.value },
                          }),
                        )
                      }
                      className={inputClass}
                    />
                  </Field>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addFormField(n))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t.addField}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{t.maxFieldsReached}</p> : null}
    </div>
  );
}
