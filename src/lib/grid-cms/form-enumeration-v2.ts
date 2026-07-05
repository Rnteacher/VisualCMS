/**
 * form-enumeration-v2.ts — Form v2 subtree enumeration (Phase E, schema-only).
 *
 * Pure walk of a `formContainer` subtree that builds the AUTHORITATIVE field
 * schema for a form, keyed by `formId`. This is the "trust the layout, not the
 * request" rule (as legacy `/api/forms/submit` already does for one widget),
 * generalized from a single widget to a container subtree.
 *
 * Schema-only: this produces the field descriptors. It does NOT read requests,
 * validate submissions, or touch the DB — that wiring lands with Phase F.
 *
 * Ordering: fields are collected in widget-array order within each section
 * (sections in order, then any nested layout-container fields), which is stable
 * and deterministic. Non-data controls (submit) are excluded from the schema.
 * Duplicate keys keep the FIRST occurrence; later collisions are dropped and
 * reported so the author can fix them.
 */

import {
  isDataFieldKind,
  isFormContainerType,
  isFormFieldType,
  normalizeFormContainerProps,
  normalizeFormFieldProps,
  type FormContainerWidgetProps,
  type FormFieldKind,
} from "./form-v2";
import type { ContainerPanel, GridSection, WidgetInstance } from "./schema";

export type EnumeratedFormV2Field = {
  key: string;
  kind: FormFieldKind;
  label: string;
  required: boolean;
  options?: { label: string; value: string }[];
};

export type EnumeratedFormV2 = {
  formId: string;
  fields: EnumeratedFormV2Field[];
  /** Keys dropped because an earlier field already claimed them. */
  droppedDuplicateKeys: string[];
};

/** Defensive cap so pathological nesting can never loop. */
const MAX_DEPTH = 8;

/** Collect form field widgets from a section's widget list, in order. */
function collectFromSection(
  section: unknown,
  depth: number,
  out: WidgetInstance[],
): void {
  if (depth > MAX_DEPTH) return;
  if (typeof section !== "object" || section === null) return;
  const widgets = (section as Partial<GridSection>).widgets;
  if (!Array.isArray(widgets)) return;

  for (const raw of widgets) {
    if (typeof raw !== "object" || raw === null) continue;
    const widget = raw as WidgetInstance;
    if (isFormFieldType(widget.type as string)) {
      out.push(widget);
      continue;
    }
    // Descend into any nested layout container that carries panels (frame/tabs/
    // accordion/carousel) so a field placed inside a layout container is still
    // found. A nested formContainer is not legal, but we still descend defensively.
    const props = widget.props as { panels?: unknown; cards?: unknown } | undefined;
    if (Array.isArray(props?.panels)) {
      for (const panel of props!.panels as ContainerPanel[]) {
        for (const ps of panel?.sections ?? []) collectFromSection(ps, depth + 1, out);
      }
    }
    if (Array.isArray(props?.cards)) {
      for (const card of props!.cards as { sections?: GridSection[] }[]) {
        for (const cs of card?.sections ?? []) collectFromSection(cs, depth + 1, out);
      }
    }
  }
}

/**
 * Enumerate the data-field schema for a `formContainer`'s props. Accepts raw
 * (unknown) props; normalizes defensively. Returns the ordered, de-duplicated
 * data fields keyed by the container's `formId`.
 */
export function enumerateFormV2Fields(containerProps: unknown): EnumeratedFormV2 {
  const { formId, panels } = normalizeFormContainerProps(containerProps);

  const fieldWidgets: WidgetInstance[] = [];
  for (const panel of panels) {
    for (const section of panel.sections) collectFromSection(section, 0, fieldWidgets);
  }

  const fields: EnumeratedFormV2Field[] = [];
  const seenKeys = new Set<string>();
  const droppedDuplicateKeys: string[] = [];

  for (const widget of fieldWidgets) {
    const props = normalizeFormFieldProps(widget.props);
    // Non-data controls (submit) never enter the data schema.
    if (!isDataFieldKind(props.fieldType)) continue;
    if (seenKeys.has(props.key)) {
      droppedDuplicateKeys.push(props.key);
      continue;
    }
    seenKeys.add(props.key);
    const field: EnumeratedFormV2Field = {
      key: props.key,
      kind: props.fieldType,
      label: props.label,
      required: props.required === true,
    };
    if (props.options && props.options.length > 0) {
      field.options = props.options.map((o) => ({ label: o.label, value: o.value }));
    }
    fields.push(field);
  }

  return { formId, fields, droppedDuplicateKeys };
}

/**
 * Convenience: enumerate from a whole `formContainer` widget instance. Returns
 * `null` when the widget is not a form container.
 */
export function enumerateFormV2FromWidget(widget: unknown): EnumeratedFormV2 | null {
  if (typeof widget !== "object" || widget === null) return null;
  const w = widget as { type?: string; props?: unknown };
  if (!isFormContainerType(w.type)) return null;
  return enumerateFormV2Fields(w.props);
}

/**
 * Find a top-level `formContainer` widget's props by id in a section list. Used
 * by the submit route to load the AUTHORITATIVE schema from the published layout
 * ("trust the layout, not the request"). Returns `null` when the id is missing
 * or the widget is not a form container. Pure; never throws.
 */
export function findFormContainerPropsById(
  sections: unknown,
  widgetId: string,
): FormContainerWidgetProps | null {
  const arr = Array.isArray(sections) ? (sections as GridSection[]) : [];
  for (const section of arr) {
    for (const widget of section?.widgets ?? []) {
      if (widget?.id === widgetId && isFormContainerType(widget.type as string)) {
        return widget.props as FormContainerWidgetProps;
      }
    }
  }
  return null;
}
