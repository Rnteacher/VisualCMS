/**
 * FormWidget — public renderer for the `form` leaf widget (F1, contact form).
 *
 * Renders a plain HTML <form> that POSTs/GETs to an author-configured action.
 * RGL-free, SSR-safe, **ZERO client JS** — native HTML5 validation + a real
 * submit target, so it works with scripting off. Netlify-Forms compatible
 * (optional `data-netlify` + hidden `form-name` + honeypot). Field labels are
 * associated via htmlFor/id. No external scripts.
 */

import { he } from "@/lib/i18n/he";
import type { FormWidgetProps, FormField } from "@/lib/grid-cms/schema";
import {
  normalizeFormProps,
  groupFieldsIntoSteps,
  formStepLabel,
} from "@/lib/grid-cms/form-utils";

const fieldWrapClass = "flex flex-col gap-1.5";
const labelClass = "text-sm font-medium";
const controlClass =
  "w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors " +
  "border-[var(--cms-color-border,#d1d5db)] bg-[var(--cms-color-surface,#ffffff)] " +
  "text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))] " +
  "focus:border-[var(--cms-color-primary,#2563eb)]";

const labelStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
};
const submitStyle = {
  backgroundColor: "var(--cms-color-primary, #2563eb)",
  color: "#ffffff",
};

/**
 * F2 — conditional-visibility data attributes consumed by `runtime/forms.js`.
 * SSR leaves the field visible (fail-open); the runtime hides + disables it when
 * the controlling field doesn't match. Returns `{}` for unconditional fields.
 */
function conditionAttrs(field: FormField): Record<string, string> {
  const c = field.visibleWhen;
  if (!c || !c.field) return {};
  return {
    "data-form-cond": "",
    "data-form-cond-field": c.field,
    "data-form-cond-value": c.value,
  };
}

function RequiredMark({ required }: { required?: boolean }) {
  if (!required) return null;
  return (
    <span aria-hidden className="text-[var(--cms-color-primary,#2563eb)]">
      {" *"}
    </span>
  );
}

function Control({ field }: { field: FormField }) {
  const common = {
    id: field.id,
    name: field.name,
    required: field.required === true,
    className: controlClass,
  };

  if (field.type === "textarea") {
    return <textarea {...common} rows={4} placeholder={field.placeholder} />;
  }
  if (field.type === "select") {
    const options = (field.options ?? []).filter((o) => o.trim());
    return (
      <select {...common}>
        <option value="">{field.placeholder ?? ""}</option>
        {options.map((opt, i) => (
          <option key={i} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "checkbox") {
    // Checkbox: the label sits beside the box, so render inline (handled by caller).
    return (
      <input
        id={field.id}
        name={field.name}
        type="checkbox"
        required={field.required === true}
        className="h-4 w-4 shrink-0"
      />
    );
  }
  if (field.type === "radio") {
    const options = (field.options ?? []).filter((o) => o.trim());
    return (
      <div role="radiogroup" aria-label={field.label} className="flex flex-col gap-1.5">
        {options.map((opt, i) => (
          <label key={i} className="flex cursor-pointer items-center gap-2 text-sm" style={labelStyle}>
            <input
              type="radio"
              name={field.name}
              value={opt}
              required={field.required === true}
              className="h-4 w-4 shrink-0"
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
    );
  }
  if (field.type === "date") {
    return <input {...common} type="date" placeholder={field.placeholder} />;
  }
  // text | email | tel
  return <input {...common} type={field.type} placeholder={field.placeholder} />;
}

/** A single field row (label + control), shared by single- and multi-step modes. */
function FieldRow({ field }: { field: FormField }) {
  return field.type === "checkbox" ? (
    <label
      className="flex cursor-pointer items-center gap-2 text-sm"
      style={labelStyle}
      {...conditionAttrs(field)}
    >
      <Control field={field} />
      <span>
        {field.label}
        <RequiredMark required={field.required} />
      </span>
    </label>
  ) : (
    <div className={fieldWrapClass} {...conditionAttrs(field)}>
      <label htmlFor={field.id} className={labelClass} style={labelStyle}>
        {field.label}
        <RequiredMark required={field.required} />
      </label>
      <Control field={field} />
    </div>
  );
}

export function FormWidget({
  props,
  pageId,
  widgetId,
}: {
  props: FormWidgetProps;
  /** F4: present only on public pages — enables first-party submission capture. */
  pageId?: string;
  widgetId?: string;
}) {
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.form;
  const { fields, action, method, submitLabel, netlify, formName, honeypot, multiStep, stepLabels, store } =
    normalizeFormProps(props);
  if (fields.length === 0) return null;

  const name = formName || "contact";

  // F4: when the author opted into first-party storage AND we have page+widget
  // context (public render only), POST to the server endpoint and stamp the
  // unit identity. This OVERRIDES the author action and Netlify wiring.
  const storeFirstParty = store && Boolean(pageId) && Boolean(widgetId);
  const effectiveAction = storeFirstParty ? "/api/forms/submit" : action;
  const effectiveMethod = storeFirstParty ? "post" : method;

  // Netlify needs a stable form name to wire submissions; default "contact".
  const netlifyAttrs = netlify && !storeFirstParty
    ? ({ "data-netlify": "true", "netlify-honeypot": honeypot ? "bot-field" : undefined, name } as Record<string, string | undefined>)
    : {};

  const steps = groupFieldsIntoSteps(fields, multiStep);
  const isMultiStep = multiStep && steps.length > 1;

  const submitButton = (
    <button
      type="submit"
      data-form-submit=""
      className="inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
      style={submitStyle}
    >
      {submitLabel || t.defaultSubmitLabel}
    </button>
  );

  return (
    <form
      dir="rtl"
      data-widget="form"
      data-widget-type="form"
      className="flex flex-col gap-4"
      method={effectiveMethod}
      {...(effectiveAction ? { action: effectiveAction } : {})}
      {...(isMultiStep ? { "data-form-multistep": "", "data-form-steps": String(steps.length) } : {})}
      {...netlifyAttrs}
    >
      {/* F4: first-party submit identity (points at PUBLIC layout data; the
          server re-validates against the authoritative field schema). */}
      {storeFirstParty ? (
        <>
          <input type="hidden" name="page_id" value={pageId} />
          <input type="hidden" name="widget_id" value={widgetId} />
        </>
      ) : null}

      {/* Netlify needs the form-name as a hidden input to associate submissions. */}
      {netlify && !storeFirstParty ? <input type="hidden" name="form-name" value={name} /> : null}

      {/* Honeypot: hidden from humans, bots fill it → submission is dropped. */}
      {honeypot ? (
        <p className="hidden" aria-hidden>
          <label>
            {t.honeypotLabel}
            <input name="bot-field" tabIndex={-1} autoComplete="off" />
          </label>
        </p>
      ) : null}

      {isMultiStep ? (
        <>
          {/* Progress indicator. SSR shows all steps as "done" markers; the runtime
              flags the active step via data-form-active. */}
          <ol data-form-progress className="flex flex-wrap items-center gap-2" aria-hidden>
            {steps.map((_, i) => (
              <li
                key={i}
                data-form-step-dot={i}
                className="flex items-center gap-1.5 text-xs font-medium text-[var(--cms-color-muted,#64748b)]"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full border border-current text-[11px]">
                  {i + 1}
                </span>
                <span>{formStepLabel(stepLabels, i, t.stepFallback)}</span>
              </li>
            ))}
          </ol>

          {steps.map((stepFields, i) => (
            <div key={i} data-form-step={i} className="flex flex-col gap-4">
              {stepFields.map((field) => (
                <FieldRow key={field.id} field={field} />
              ))}
            </div>
          ))}

          {/* Navigation. prev/next are runtime-only (hidden for JS-off); the real
              submit always renders so the whole form still works without scripts. */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-form-prev=""
              hidden
              className="inline-flex items-center justify-center rounded-md border border-[var(--cms-color-border,#d1d5db)] px-4 py-2 text-sm font-medium"
              style={labelStyle}
            >
              {t.stepPrev}
            </button>
            <button
              type="button"
              data-form-next=""
              hidden
              className="inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={submitStyle}
            >
              {t.stepNext}
            </button>
            {submitButton}
          </div>
        </>
      ) : (
        <>
          {fields.map((field) => (
            <FieldRow key={field.id} field={field} />
          ))}
          {submitButton}
        </>
      )}
    </form>
  );
}
