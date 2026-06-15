/**
 * form-utils.ts — pure helpers for the `form` leaf widget (F1, contact form).
 *
 * The form widget renders a **plain HTML `<form>`** that POSTs (or GETs) to an
 * author-configured `action` URL. It is fully functional with **zero client JS**
 * (native HTML5 validation + a real submit target) and is **Netlify-Forms
 * compatible** (optional `data-netlify` + hidden `form-name` + a honeypot), which
 * is exactly how the chamama benchmark's contact form works.
 *
 * Deliberately migration-free: submissions go to the author's endpoint (Netlify
 * Forms / Formspree / a custom URL). A built-in submissions store is deferred
 * (needs a DB table → owner approval).
 *
 * Rules (asserted in form.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every field gets a stable, unique `id`; duplicates/missing ids repaired.
 *   - `name` is sanitised to a safe form-field token; auto-derived from the label
 *     when empty.
 *   - `action` is sanitised with the shared href allowlist; unsafe → empty (the
 *     form then posts to the same page, which is the Netlify-Forms default).
 *   - At most MAX_FORM_FIELDS fields; `select` options capped + de-blanked.
 */

import { sanitizeHref } from "./wrapper-link";
import type { GridSection } from "./schema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export const FORM_FIELD_TYPES = ["text", "email", "tel", "date", "textarea", "select", "radio", "checkbox"] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

/** Field types that carry a list of `options` (choices). */
export const FORM_OPTION_FIELD_TYPES: readonly FormFieldType[] = ["select", "radio"];
export function fieldTypeHasOptions(type: FormFieldType): boolean {
  return FORM_OPTION_FIELD_TYPES.includes(type);
}

export const FORM_METHODS = ["post", "get"] as const;
export type FormMethod = (typeof FORM_METHODS)[number];

/**
 * F2 — conditional visibility: show this field only when another field (by
 * `name`) currently equals `value`. SSR renders all fields (fail-open); the
 * `runtime/forms.js` toggles + disables hidden inputs so they don't submit.
 */
export type FormFieldCondition = {
  /** The controlling field's `name`. */
  field: string;
  /** The value the controlling field must equal for this field to show. */
  value: string;
};

export type FormField = {
  id: string;
  type: FormFieldType;
  /** Visible label. */
  label: string;
  /** HTML form-field `name` (sanitised). */
  name: string;
  placeholder?: string;
  required?: boolean;
  /** Choices for `select` fields. */
  options?: string[];
  /** F2 — show only when another field equals a value. */
  visibleWhen?: FormFieldCondition;
  /**
   * F3 — 1-based step this field belongs to (multi-step forms). Omitted/`1` for
   * the first step. Ignored unless the form has `multiStep` on.
   */
  step?: number;
};

export type FormWidgetProps = {
  fields: FormField[];
  /** Submit URL. Sanitised; empty = post to the same page (Netlify default). */
  action?: string;
  method?: FormMethod;
  submitLabel?: string;
  /** Emit Netlify-Forms attributes (`data-netlify`, hidden `form-name`). */
  netlify?: boolean;
  /** Form identifier (used as the Netlify `form-name`). */
  formName?: string;
  /** Add a hidden honeypot field (`bot-field`) for spam filtering. */
  honeypot?: boolean;
  /**
   * F3 — render the form as a multi-step wizard: fields are grouped by their
   * `step`, only one step shows at a time (runtime), prev/next navigation, and
   * a progress indicator. SSR renders ALL steps (fail-open) so JS-off submits
   * the whole form as one page.
   */
  multiStep?: boolean;
  /** F3 — optional display names for the steps (index 0 = step 1). */
  stepLabels?: string[];
  /**
   * F4 — capture submissions first-party: the renderer points the form at the
   * server submit endpoint (overriding `action`) and stamps the page/widget id
   * so the server can validate against the authoritative field schema and store
   * the submission. Requires page+widget context at render (public pages only).
   */
  store?: boolean;
  /** F4 — content-type key/slug to also create a draft entry from each submission. */
  mapToContentType?: string;
  /** F4 — the form field `name` whose value becomes the created entry's title. */
  mapTitleField?: string;
  /** F4 — map form field `name` → content-type field key. */
  fieldMap?: Record<string, string>;
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const MAX_FORM_FIELDS = 12;
export const MAX_FORM_OPTIONS = 12;
export const MAX_FORM_STEPS = 6;

const MAX_LABEL_LENGTH = 80;
const MAX_NAME_LENGTH = 60;
const MAX_PLACEHOLDER_LENGTH = 80;
const MAX_OPTION_LENGTH = 80;
const MAX_SUBMIT_LABEL_LENGTH = 40;
const MAX_FORM_NAME_LENGTH = 60;
const MAX_STEP_LABEL_LENGTH = 40;

const DEFAULT_METHOD: FormMethod = "post";

export type NormalizedFormProps = {
  fields: FormField[];
  action: string;
  method: FormMethod;
  submitLabel: string;
  netlify: boolean;
  formName: string;
  honeypot: boolean;
  multiStep: boolean;
  stepLabels: string[];
  store: boolean;
  mapToContentType: string;
  mapTitleField: string;
  fieldMap: Record<string, string>;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genFormFieldId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `ff-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeFieldType(value: unknown): FormFieldType {
  return FORM_FIELD_TYPES.includes(value as FormFieldType)
    ? (value as FormFieldType)
    : "text";
}

export function normalizeFormMethod(value: unknown): FormMethod {
  return FORM_METHODS.includes(value as FormMethod) ? (value as FormMethod) : DEFAULT_METHOD;
}

/**
 * Turn an arbitrary string into a safe HTML form-field `name`: lower-case, keep
 * `[a-z0-9_-]`, collapse the rest to `-`, trim leading/trailing `-`. Falls back
 * to "field" when nothing usable remains.
 */
export function sanitizeFieldName(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, MAX_NAME_LENGTH);
  return slug || "field";
}

function normalizeOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  // Keep entries (incl. empty) so the editor can add-then-type; renderer skips
  // blanks. Cap count + length.
  return value.slice(0, MAX_FORM_OPTIONS).map((o) => coerceString(o, MAX_OPTION_LENGTH));
}

/** Normalise a conditional-visibility rule; drops it when the field ref is blank. */
function normalizeFieldCondition(value: unknown): FormFieldCondition | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const c = value as Partial<FormFieldCondition>;
  if (typeof c.field !== "string" || !c.field.trim()) return undefined;
  const field = sanitizeFieldName(c.field);
  return { field, value: coerceString(c.value, MAX_OPTION_LENGTH) };
}

/** Clamp a field's step to an integer in [1, MAX_FORM_STEPS]; default 1. */
export function clampFormStep(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 1;
  if (n < 1) return 1;
  if (n > MAX_FORM_STEPS) return MAX_FORM_STEPS;
  return n;
}

function normalizeField(entry: unknown, id: string): FormField {
  const c = typeof entry === "object" && entry !== null ? (entry as Partial<FormField>) : {};
  const label = coerceString(c.label, MAX_LABEL_LENGTH);
  const type = normalizeFieldType(c.type);
  const rawName = typeof c.name === "string" ? c.name : "";
  const name = sanitizeFieldName(rawName || label);
  const field: FormField = { id, type, label, name };
  const placeholder = coerceString(c.placeholder, MAX_PLACEHOLDER_LENGTH).trim();
  if (placeholder) field.placeholder = placeholder;
  if (c.required === true) field.required = true;
  if (fieldTypeHasOptions(type)) field.options = normalizeOptions(c.options);
  const cond = normalizeFieldCondition(c.visibleWhen);
  if (cond) field.visibleWhen = cond;
  // Persist `step` only when it's beyond the first step (keeps single-step data clean).
  const step = clampFormStep(c.step);
  if (step > 1) field.step = step;
  return field;
}

function normalizeStepLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_FORM_STEPS).map((s) => coerceString(s, MAX_STEP_LABEL_LENGTH));
}

/** Normalise a `formField name → contentField key` map; drops blank pairs. */
function normalizeFieldMap(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const key = sanitizeSlugOrEmpty(k);
    const target = sanitizeSlugOrEmpty(v);
    if (key && target && Object.keys(out).length < MAX_FORM_FIELDS) {
      out[key] = target;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

export function normalizeFormProps(props: unknown): NormalizedFormProps {
  const raw = typeof props === "object" && props !== null ? (props as Partial<FormWidgetProps>) : {};

  const rawFields = Array.isArray(raw.fields) ? raw.fields : [];
  const seen = new Set<string>();
  const fields: FormField[] = [];
  for (const entry of rawFields.slice(0, MAX_FORM_FIELDS)) {
    const c = typeof entry === "object" && entry !== null ? (entry as Partial<FormField>) : {};
    const rawId = typeof c.id === "string" ? c.id : "";
    const id = rawId && !seen.has(rawId) ? rawId : genFormFieldId();
    seen.add(id);
    fields.push(normalizeField(entry, id));
  }

  return {
    fields,
    action: sanitizeHref(raw.action) ?? "",
    method: normalizeFormMethod(raw.method),
    submitLabel: coerceString(raw.submitLabel, MAX_SUBMIT_LABEL_LENGTH),
    netlify: raw.netlify === true,
    formName: coerceString(raw.formName, MAX_FORM_NAME_LENGTH).trim(),
    honeypot: raw.honeypot === true,
    multiStep: raw.multiStep === true,
    stepLabels: normalizeStepLabels(raw.stepLabels),
    store: raw.store === true,
    mapToContentType: sanitizeSlugOrEmpty(raw.mapToContentType),
    mapTitleField: sanitizeSlugOrEmpty(raw.mapTitleField),
    fieldMap: normalizeFieldMap(raw.fieldMap),
  };
}

/** Slug-sanitise a value, returning "" for blank/unusable input (no "field" fallback). */
function sanitizeSlugOrEmpty(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "";
  const slug = sanitizeFieldName(value);
  return slug === "field" && !/field/i.test(value) ? "" : slug;
}

// ---------------------------------------------------------------------------
// Multi-step (F3) helpers
// ---------------------------------------------------------------------------

/**
 * Group fields into ordered steps. Single-step (or `multiStep` off) ⇒ one group
 * holding every field. Multi-step ⇒ the DISTINCT step numbers actually used are
 * sorted ascending and remapped to contiguous steps, so authoring steps 1,3,5
 * still renders as three back-to-back steps with no empty gaps.
 */
export function groupFieldsIntoSteps(fields: FormField[], multiStep: boolean): FormField[][] {
  if (!multiStep) return fields.length ? [fields] : [];
  const used = Array.from(new Set(fields.map((f) => clampFormStep(f.step)))).sort((a, b) => a - b);
  if (!used.length) return [];
  const indexOf = new Map(used.map((s, i) => [s, i] as const));
  const groups: FormField[][] = used.map(() => []);
  for (const f of fields) groups[indexOf.get(clampFormStep(f.step)) ?? 0].push(f);
  return groups;
}

/** True when the form should render as a multi-step wizard (more than one step). */
export function formIsMultiStep(props: FormWidgetProps): boolean {
  const n = normalizeFormProps(props);
  return n.multiStep && groupFieldsIntoSteps(n.fields, true).length > 1;
}

/** Display label for a step index (0-based): author label or "Step N". */
export function formStepLabel(stepLabels: string[], index: number, fallback: string): string {
  const label = stepLabels[index]?.trim();
  return label || `${fallback} ${index + 1}`;
}

// ---------------------------------------------------------------------------
// Field operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addFormField(props: FormWidgetProps): FormWidgetProps {
  const n = normalizeFormProps(props);
  if (n.fields.length >= MAX_FORM_FIELDS) return n;
  return { ...n, fields: [...n.fields, { id: genFormFieldId(), type: "text", label: "", name: "" }] };
}

export function removeFormField(props: FormWidgetProps, fieldId: string): FormWidgetProps {
  const n = normalizeFormProps(props);
  return { ...n, fields: n.fields.filter((f) => f.id !== fieldId) };
}

export function moveFormField(props: FormWidgetProps, index: number, delta: number): FormWidgetProps {
  const n = normalizeFormProps(props);
  const fields = [...n.fields];
  const target = index + delta;
  if (index < 0 || index >= fields.length || target < 0 || target >= fields.length) return n;
  const [moved] = fields.splice(index, 1);
  fields.splice(target, 0, moved);
  return { ...n, fields };
}

type FieldPatch = Partial<
  Pick<FormField, "type" | "label" | "name" | "placeholder" | "required" | "options" | "visibleWhen" | "step">
>;

export function updateFormField(
  props: FormWidgetProps,
  fieldId: string,
  patch: FieldPatch,
): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    fields: n.fields.map((field) => {
      if (field.id !== fieldId) return field;
      const next: FormField = { ...field };
      if (patch.type !== undefined) {
        next.type = normalizeFieldType(patch.type);
        // Options only make sense for select/radio; seed/clear accordingly.
        if (fieldTypeHasOptions(next.type)) next.options = field.options ?? [];
        else delete next.options;
      }
      if (patch.label !== undefined) next.label = coerceString(patch.label, MAX_LABEL_LENGTH);
      if (patch.name !== undefined) next.name = sanitizeFieldName(coerceString(patch.name, MAX_NAME_LENGTH));
      if (patch.placeholder !== undefined)
        next.placeholder = coerceString(patch.placeholder, MAX_PLACEHOLDER_LENGTH) || undefined;
      if (patch.required !== undefined) next.required = patch.required === true ? true : undefined;
      if (patch.options !== undefined) next.options = normalizeOptions(patch.options);
      if (patch.visibleWhen !== undefined) {
        const cond = normalizeFieldCondition(patch.visibleWhen);
        if (cond) next.visibleWhen = cond;
        else delete next.visibleWhen;
      }
      if (patch.step !== undefined) {
        const step = clampFormStep(patch.step);
        if (step > 1) next.step = step;
        else delete next.step;
      }
      return next;
    }),
  };
}

// --- conditional-visibility (F2) helpers -----------------------------------

/** True when a field has a usable conditional-visibility rule. */
export function formFieldIsConditional(field: FormField): boolean {
  return Boolean(field.visibleWhen && field.visibleWhen.field);
}

/** True when ANY field in the form is conditionally visible. */
export function formHasConditionalFields(props: FormWidgetProps): boolean {
  return normalizeFormProps(props).fields.some(formFieldIsConditional);
}

/**
 * True when the layout contains a `form` widget that needs `runtime/forms.js`:
 * either a conditional field (F2) or a multi-step wizard (F3). Forms live at
 * section level (they are not in the nested-leaf palette), so a top-level scan
 * is sufficient.
 */
export function sectionsNeedFormsRuntime(sections: GridSection[]): boolean {
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type !== "form") continue;
      const props = widget.props as FormWidgetProps;
      if (formHasConditionalFields(props) || formIsMultiStep(props)) return true;
    }
  }
  return false;
}

/**
 * F4 — locate a `form` widget's props by id within flattened sections (used by
 * the submit endpoint to read the AUTHORITATIVE field schema from the page
 * layout, never from the request). Returns null when not found / not a form.
 */
export function findFormWidgetProps(sections: GridSection[], widgetId: string): FormWidgetProps | null {
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.id === widgetId && widget.type === "form") {
        return widget.props as FormWidgetProps;
      }
    }
  }
  return null;
}

// --- select option ops -----------------------------------------------------

export function addFormFieldOption(props: FormWidgetProps, fieldId: string): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    fields: n.fields.map((f) =>
      f.id === fieldId && fieldTypeHasOptions(f.type) && (f.options?.length ?? 0) < MAX_FORM_OPTIONS
        ? { ...f, options: [...(f.options ?? []), ""] }
        : f,
    ),
  };
}

export function updateFormFieldOption(
  props: FormWidgetProps,
  fieldId: string,
  index: number,
  value: string,
): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    fields: n.fields.map((f) =>
      f.id === fieldId && f.options
        ? { ...f, options: f.options.map((o, i) => (i === index ? coerceString(value, MAX_OPTION_LENGTH) : o)) }
        : f,
    ),
  };
}

export function removeFormFieldOption(
  props: FormWidgetProps,
  fieldId: string,
  index: number,
): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    fields: n.fields.map((f) =>
      f.id === fieldId && f.options ? { ...f, options: f.options.filter((_, i) => i !== index) } : f,
    ),
  };
}

export function setFormOption(
  props: FormWidgetProps,
  patch: Partial<
    Pick<
      FormWidgetProps,
      | "action"
      | "method"
      | "submitLabel"
      | "netlify"
      | "formName"
      | "honeypot"
      | "multiStep"
      | "store"
      | "mapToContentType"
      | "mapTitleField"
    >
  >,
): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    ...(patch.action !== undefined ? { action: sanitizeHref(patch.action) ?? "" } : {}),
    ...(patch.method !== undefined ? { method: normalizeFormMethod(patch.method) } : {}),
    ...(patch.submitLabel !== undefined
      ? { submitLabel: coerceString(patch.submitLabel, MAX_SUBMIT_LABEL_LENGTH) }
      : {}),
    ...(patch.netlify !== undefined ? { netlify: patch.netlify === true } : {}),
    ...(patch.formName !== undefined
      ? { formName: coerceString(patch.formName, MAX_FORM_NAME_LENGTH).trim() }
      : {}),
    ...(patch.honeypot !== undefined ? { honeypot: patch.honeypot === true } : {}),
    ...(patch.multiStep !== undefined ? { multiStep: patch.multiStep === true } : {}),
    ...(patch.store !== undefined ? { store: patch.store === true } : {}),
    ...(patch.mapToContentType !== undefined
      ? { mapToContentType: sanitizeSlugOrEmpty(patch.mapToContentType) }
      : {}),
    ...(patch.mapTitleField !== undefined
      ? { mapTitleField: sanitizeSlugOrEmpty(patch.mapTitleField) }
      : {}),
  };
}

/** Set one form field's content-mapping target (formField name → contentField key). */
export function setFormFieldMap(props: FormWidgetProps, formFieldName: string, contentFieldKey: string): FormWidgetProps {
  const n = normalizeFormProps(props);
  const fieldMap = { ...n.fieldMap };
  const key = sanitizeSlugOrEmpty(formFieldName);
  if (!key) return n;
  const target = sanitizeSlugOrEmpty(contentFieldKey);
  if (target) fieldMap[key] = target;
  else delete fieldMap[key];
  return { ...n, fieldMap };
}

/** Set the display label for a single step (0-based index); pads gaps with "". */
export function setFormStepLabel(props: FormWidgetProps, index: number, value: string): FormWidgetProps {
  const n = normalizeFormProps(props);
  if (index < 0 || index >= MAX_FORM_STEPS) return n;
  const labels = [...n.stepLabels];
  while (labels.length <= index) labels.push("");
  labels[index] = coerceString(value, MAX_STEP_LABEL_LENGTH);
  return { ...n, stepLabels: labels };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function deepCloneFormProps(props: unknown): FormWidgetProps {
  const n = normalizeFormProps(props);
  return {
    ...n,
    stepLabels: [...n.stepLabels],
    fieldMap: { ...n.fieldMap },
    fields: n.fields.map((f) => ({
      ...f,
      id: genFormFieldId(),
      ...(f.options ? { options: [...f.options] } : {}),
    })),
  };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget so each instance gets fresh ids)
// ---------------------------------------------------------------------------

export function createDefaultFormProps(): FormWidgetProps {
  return {
    method: "post",
    netlify: false,
    honeypot: true,
    submitLabel: "",
    fields: [
      { id: genFormFieldId(), type: "text", label: "", name: "name", required: true },
      { id: genFormFieldId(), type: "email", label: "", name: "email", required: true },
      { id: genFormFieldId(), type: "textarea", label: "", name: "message", required: true },
    ],
  };
}
