/**
 * FormFieldWidget — public renderer for a Form v2 `formField` widget (Phase F).
 *
 * Renders ONE native, accessible form control by `props.fieldType`. Pure HTML +
 * CSS, ZERO client JS — native HTML5 validation and a real `name` (the field
 * `key`), so it works with scripting off. The enclosing `<form>` is emitted by
 * the `formContainer` renderer; this widget only emits the control + label.
 *
 * Theme-token aware (same CSS-var classes as the legacy form). Props are
 * normalized defensively so malformed layout data can never crash the renderer.
 */

import { he } from "@/lib/i18n/he";
import { normalizeFormFieldProps, type FormFieldWidgetProps } from "@/lib/grid-cms/form-v2";

const formT = he.admin.pages.detail.structuredEditor.widgetEditor.form;

const fieldWrapClass = "flex flex-col gap-1.5";
const labelClass = "text-sm font-medium";
const controlClass =
  "w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors " +
  "border-[var(--cms-color-border,#d1d5db)] bg-[var(--cms-color-surface,#ffffff)] " +
  "text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))] " +
  "focus:border-[var(--cms-color-primary,#2563eb)]";
const labelStyle = { color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))" };
const submitStyle = { backgroundColor: "var(--cms-color-primary, #2563eb)", color: "#ffffff" };

/** Maps a field kind to its native `<input type>` (kinds with a bespoke control return null). */
function inputType(kind: string): string | null {
  switch (kind) {
    case "email":
      return "email";
    case "phone":
      return "tel";
    case "number":
      return "number";
    case "date":
      return "date";
    case "text":
      return "text";
    default:
      return null;
  }
}

function RequiredMark({ required }: { required?: boolean }) {
  if (!required) return null;
  return (
    <span aria-hidden className="text-[var(--cms-color-primary,#2563eb)]">
      {" *"}
    </span>
  );
}

export function FormFieldWidget({ props }: { props: FormFieldWidgetProps }) {
  const field = normalizeFormFieldProps(props);
  const { fieldType, key, label, placeholder, required, helpText, options } = field;
  const id = `f_${key}`;
  const common = { id, name: key, required: required === true, className: controlClass };

  // submit — a real submit button; no label row.
  if (fieldType === "submit") {
    return (
      <button
        type="submit"
        data-form-submit=""
        className="inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
        style={submitStyle}
      >
        {label || formT.defaultSubmitLabel}
      </button>
    );
  }

  // hidden — no visible control; the value is authored elsewhere (Phase F+).
  if (fieldType === "hidden") {
    return <input type="hidden" name={key} value={placeholder ?? ""} />;
  }

  let control: React.ReactNode;
  const nativeType = inputType(fieldType);
  if (nativeType) {
    control = <input {...common} type={nativeType} placeholder={placeholder} />;
  } else if (fieldType === "textarea") {
    control = <textarea {...common} rows={4} placeholder={placeholder} />;
  } else if (fieldType === "select") {
    control = (
      <select {...common}>
        <option value="">{placeholder ?? ""}</option>
        {(options ?? []).map((o) => (
          <option key={o.id} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (fieldType === "radio") {
    control = (
      <div role="radiogroup" aria-label={label} className="flex flex-col gap-1.5">
        {(options ?? []).map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2 text-sm" style={labelStyle}>
            <input type="radio" name={key} value={o.value} required={required === true} className="h-4 w-4 shrink-0" />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    );
  } else if (fieldType === "checkbox") {
    // With options → a checkbox group (multi-select, name repeats). Without →
    // a single boolean checkbox rendered inline with its label.
    if (options && options.length > 0) {
      control = (
        <div className="flex flex-col gap-1.5">
          {options.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-2 text-sm" style={labelStyle}>
              <input type="checkbox" name={key} value={o.value} className="h-4 w-4 shrink-0" />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      );
    } else {
      return (
        <label className="flex cursor-pointer items-center gap-2 text-sm" style={labelStyle}>
          <input id={id} name={key} type="checkbox" required={required === true} className="h-4 w-4 shrink-0" />
          <span>
            {label}
            <RequiredMark required={required} />
          </span>
        </label>
      );
    }
  } else {
    control = <input {...common} type="text" placeholder={placeholder} />;
  }

  return (
    <div className={fieldWrapClass}>
      <label htmlFor={id} className={labelClass} style={labelStyle}>
        {label}
        <RequiredMark required={required} />
      </label>
      {control}
      {helpText ? <p className="text-xs text-[var(--cms-color-muted,#64748b)]">{helpText}</p> : null}
    </div>
  );
}
