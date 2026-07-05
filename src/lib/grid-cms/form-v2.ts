/**
 * form-v2.ts — Form v2 architecture FOUNDATION (Phase E).
 *
 * Pure, framework-free model + policy for the target Form v2 architecture, where
 * a Form is a CONTAINER (`formContainer`) and fields are real widgets (`formField`)
 * that live only inside a form context and share one form identity (`formId`).
 *
 * This module is deliberately standalone: it imports only TYPES from `./schema`
 * and the leaf allowlist from `./containment-policy`. It does NOT register the new
 * widget types into the global `WidgetType` union, the widget registry, the
 * renderer, or the editor palette — that live wiring (plus field renderers, the
 * `<form>` wrapper, and submit) lands with Phase F. Keeping the foundation as a
 * pure module means the legacy `form` widget and the whole editor are untouched,
 * and the model is trivially reversible.
 *
 * Rules (enforced here, asserted in form-v2.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Field widgets are allowed ONLY when a `formContainer` is in the ancestry.
 *   - A form container's nested palette = leaf widgets + `formField` (NO nested
 *     containers, NO componentInstance, NO nested formContainer).
 *   - Field keys are slugged + bounded; option values normalized.
 */

import { NESTED_PANEL_ALLOWED_WIDGET_TYPES } from "./containment-policy";
import type { ContainerPanel, GridSection } from "./schema";

// ---------------------------------------------------------------------------
// Widget type identifiers (string constants — NOT yet in the global union)
// ---------------------------------------------------------------------------

/** The Form v2 container widget type (holds one nested panel + a formId). */
export const FORM_CONTAINER_WIDGET_TYPE = "formContainer";
/** The single Form v2 field widget type; the concrete input is `props.fieldType`. */
export const FORM_FIELD_WIDGET_TYPE = "formField";

// ---------------------------------------------------------------------------
// Field kinds
// ---------------------------------------------------------------------------

/** Phase F MVP field kinds. Repeater/step/condition are separate types (G/H). */
export const FORM_FIELD_KINDS = [
  "text",
  "email",
  "phone",
  "textarea",
  "number",
  "date",
  "select",
  "radio",
  "checkbox",
  "hidden",
  "submit",
] as const;
export type FormFieldKind = (typeof FORM_FIELD_KINDS)[number];

const FORM_FIELD_KIND_SET = new Set<string>(FORM_FIELD_KINDS);
const DEFAULT_FIELD_KIND: FormFieldKind = "text";

/** Kinds that present a fixed set of choices (need `options`). */
export const OPTION_FIELD_KINDS: readonly FormFieldKind[] = ["select", "radio", "checkbox"];
const OPTION_FIELD_KIND_SET = new Set<FormFieldKind>(OPTION_FIELD_KINDS);

/** Kinds that do NOT contribute a data value to the submission schema. */
export const NON_DATA_FIELD_KINDS: readonly FormFieldKind[] = ["submit"];
const NON_DATA_FIELD_KIND_SET = new Set<FormFieldKind>(NON_DATA_FIELD_KINDS);

export function isOptionFieldKind(kind: FormFieldKind): boolean {
  return OPTION_FIELD_KIND_SET.has(kind);
}
export function isDataFieldKind(kind: FormFieldKind): boolean {
  return !NON_DATA_FIELD_KIND_SET.has(kind);
}
export function normalizeFieldKind(value: unknown): FormFieldKind {
  return typeof value === "string" && FORM_FIELD_KIND_SET.has(value)
    ? (value as FormFieldKind)
    : DEFAULT_FIELD_KIND;
}

// ---------------------------------------------------------------------------
// Prop shapes
// ---------------------------------------------------------------------------

export type FormFieldOption = {
  id: string;
  label: string;
  value: string;
};

export type FormFieldWidgetProps = {
  fieldType: FormFieldKind;
  /** Machine key (slug) — the submission data key. Unique within a form. */
  key: string;
  /** Author-facing label. */
  label: string;
  placeholder?: string;
  required?: boolean;
  helpText?: string;
  /** Choices for select/radio/checkbox. Ignored (dropped) for other kinds. */
  options?: FormFieldOption[];
};

export type FormContainerWidgetProps = {
  /** Stable form identity — submissions/notify/PDF key off this. */
  formId: string;
  /** Exactly one nested panel (the form body), mirroring the `frame` container. */
  panels: ContainerPanel[];
};

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isFormContainerType(type: string | undefined): boolean {
  return type === FORM_CONTAINER_WIDGET_TYPE;
}
export function isFormFieldType(type: string | undefined): boolean {
  return type === FORM_FIELD_WIDGET_TYPE;
}

// ---------------------------------------------------------------------------
// Key / option / id normalization
// ---------------------------------------------------------------------------

const KEY_MAX = 60;

/**
 * Slug a raw label/key into a safe machine key: lowercase, `[a-z0-9_]`, spaces
 * and separators → `_`, collapsed, trimmed, length-bounded. Falls back to
 * `"field"` when nothing usable remains.
 */
export function normalizeFieldKey(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  const slug = s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, KEY_MAX);
  return slug || "field";
}

let optionIdCounter = 0;
function genOptionId(): string {
  optionIdCounter = (optionIdCounter + 1) % 1_000_000;
  return `opt-${Date.now().toString(36)}${optionIdCounter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function normalizeOption(raw: unknown, index: number): FormFieldOption {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<FormFieldOption>;
  const label = typeof r.label === "string" && r.label.trim() ? r.label.trim() : `Option ${index + 1}`;
  const value =
    typeof r.value === "string" && r.value.trim() ? r.value.trim() : normalizeFieldKey(label);
  const id = typeof r.id === "string" && r.id.trim() ? r.id.trim() : genOptionId();
  return { id, label, value };
}

// ---------------------------------------------------------------------------
// Field prop normalization
// ---------------------------------------------------------------------------

export function normalizeFormFieldProps(raw: unknown): FormFieldWidgetProps {
  const p = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<FormFieldWidgetProps>;
  const fieldType = normalizeFieldKind(p.fieldType);
  const key = normalizeFieldKey(p.key ?? p.label);
  const label = typeof p.label === "string" ? p.label.trim() : "";
  const out: FormFieldWidgetProps = { fieldType, key, label };
  if (typeof p.placeholder === "string" && p.placeholder.trim()) out.placeholder = p.placeholder.trim();
  if (p.required === true) out.required = true;
  if (typeof p.helpText === "string" && p.helpText.trim()) out.helpText = p.helpText.trim();
  if (isOptionFieldKind(fieldType)) {
    const arr = Array.isArray(p.options) ? p.options : [];
    out.options = arr.map((o, i) => normalizeOption(o, i));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Container prop normalization + defaults
// ---------------------------------------------------------------------------

let idCounter = 0;
function genId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function makeEmptySection(): GridSection {
  return {
    id: genId("sec"),
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    layouts: { desktop: [], tablet: [], mobile: [] },
    widgets: [],
  };
}

function makeEmptyPanel(): ContainerPanel {
  return { id: genId("panel"), title: "Form", sections: [makeEmptySection()] };
}

/** A fresh, valid form identity (slug-safe). */
export function generateFormId(): string {
  return genId("form");
}

/** Default field props for a given kind (empty author-facing values). */
export function createDefaultFormFieldProps(kind: FormFieldKind = DEFAULT_FIELD_KIND): FormFieldWidgetProps {
  const props: FormFieldWidgetProps = {
    fieldType: normalizeFieldKind(kind),
    key: "",
    label: "",
  };
  if (isOptionFieldKind(props.fieldType)) {
    props.options = [normalizeOption({ label: "Option 1" }, 0), normalizeOption({ label: "Option 2" }, 1)];
  }
  return normalizeFormFieldProps(props);
}

/** Default form container: a fresh formId + a single empty panel. */
export function createDefaultFormContainerProps(): FormContainerWidgetProps {
  return { formId: generateFormId(), panels: [makeEmptyPanel()] };
}

/**
 * Normalize form container props: guarantee a non-empty `formId` and EXACTLY ONE
 * panel with at least one section (mirrors the single-panel `frame` model). Deep
 * nested-widget normalization is handled by the container plumbing when the type
 * is wired live (Phase F); this keeps the foundation shallow + pure.
 */
export function normalizeFormContainerProps(raw: unknown): FormContainerWidgetProps {
  const p = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<FormContainerWidgetProps>;
  const formId = typeof p.formId === "string" && p.formId.trim() ? p.formId.trim() : generateFormId();
  const rawPanels = Array.isArray(p.panels) ? p.panels : [];
  const first = rawPanels[0];
  const panel: ContainerPanel =
    first && typeof first === "object"
      ? {
          id: typeof first.id === "string" && first.id ? first.id : genId("panel"),
          title: typeof first.title === "string" && first.title.trim() ? first.title.trim() : "Form",
          sections:
            Array.isArray(first.sections) && first.sections.length > 0
              ? first.sections
              : [makeEmptySection()],
        }
      : makeEmptyPanel();
  return { formId, panels: [panel] };
}

// ---------------------------------------------------------------------------
// Containment policy (field context + form-container nested palette)
// ---------------------------------------------------------------------------

/**
 * The nested palette allowed inside a `formContainer`: the shared leaf widgets
 * (copy/layout/media) PLUS the form field widget. Explicitly NOT: other
 * containers, componentInstance, or a nested formContainer.
 */
export const FORM_CONTAINER_NESTED_ALLOWED: readonly string[] = [
  ...NESTED_PANEL_ALLOWED_WIDGET_TYPES,
  FORM_FIELD_WIDGET_TYPE,
];
const FORM_CONTAINER_NESTED_ALLOWED_SET = new Set<string>(FORM_CONTAINER_NESTED_ALLOWED);

/** True when `type` may be inserted inside a form container. */
export function canInsertInFormContainer(type: string | undefined): boolean {
  return typeof type === "string" && FORM_CONTAINER_NESTED_ALLOWED_SET.has(type);
}

/**
 * Field-containment rule: a `formField` may be inserted only when a
 * `formContainer` appears somewhere in the insert target's ancestor chain.
 * `ancestorTypes` is the ordered list of container types enclosing the target.
 */
export function isFormFieldAllowedInAncestry(ancestorTypes: readonly string[] | undefined): boolean {
  return Array.isArray(ancestorTypes) && ancestorTypes.some((t) => isFormContainerType(t));
}

/**
 * Combined insertion decision for the Form v2 palette-containment policy:
 *   - `formField` → allowed only under a `formContainer` ancestor.
 *   - `formContainer` → NOT allowed inside another form container (no nested forms).
 *   - any other type → allowed (ordinary layout/copy/media), unrestricted here.
 */
export function canInsertFormWidgetInContext(
  type: string,
  ancestorTypes: readonly string[] | undefined,
): boolean {
  const ancestors = Array.isArray(ancestorTypes) ? ancestorTypes : [];
  if (isFormFieldType(type)) return isFormFieldAllowedInAncestry(ancestors);
  if (isFormContainerType(type)) return !ancestors.some((t) => isFormContainerType(t));
  return true;
}
