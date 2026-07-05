/**
 * form-enumeration.ts — pure discovery of first-party (`store`) forms across a
 * site's published pages, for the notify-rules admin UI (F4).
 *
 * A notification rule only ever fires for a form that POSTs to the first-party
 * submit endpoint (`store: true`) — that's the one place `resolveNotifyRecipient`
 * is consulted. So enumeration deliberately surfaces ONLY stored forms, keyed by
 * `(pageId, widgetId)`, with their field `name`s (the admissible `matchField`s).
 *
 * Pure: no React, no DB, no `server-only`. Takes already-loaded page records and
 * walks their layout via the document model + form normaliser. Assertable.
 */

import { normalizeGridDocument, documentToSections } from "./document-model";
import { normalizeFormProps } from "./form-utils";

/** Minimal page shape the enumerator needs (id + title + raw layout JSON). */
export type EnumerablePage = {
  id: string;
  title: string;
  layout: unknown;
};

/** One discovered stored form, with the field names usable as a `matchField`. */
export type EnumeratedForm = {
  pageId: string;
  pageTitle: string;
  widgetId: string;
  /** Author's form name, or "" when unset (the UI supplies a fallback label). */
  formName: string;
  /** Distinct, non-empty field `name`s, in field order. */
  fieldNames: string[];
};

/** Distinct field names (order-preserving, blanks dropped). */
function distinctFieldNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of names) {
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Enumerate every `store: true` form across the given pages. Forms live at
 * section level (not in the nested-leaf palette), so a top-level widget scan is
 * sufficient — mirroring `findFormWidgetProps`.
 */
export function enumerateForms(pages: readonly EnumerablePage[]): EnumeratedForm[] {
  const out: EnumeratedForm[] = [];
  for (const page of pages) {
    const sections = documentToSections(normalizeGridDocument(page.layout));
    for (const section of sections) {
      for (const widget of section.widgets) {
        if (widget.type !== "form") continue;
        const props = normalizeFormProps(widget.props);
        if (!props.store) continue;
        out.push({
          pageId: page.id,
          pageTitle: page.title,
          widgetId: widget.id,
          formName: props.formName,
          fieldNames: distinctFieldNames(props.fields.map((f) => f.name)),
        });
      }
    }
  }
  return out;
}

/** Find one enumerated form by its `(pageId, widgetId)` key. */
export function findEnumeratedForm(
  forms: readonly EnumeratedForm[],
  pageId: string,
  widgetId: string,
): EnumeratedForm | null {
  return forms.find((f) => f.pageId === pageId && f.widgetId === widgetId) ?? null;
}

/**
 * Validate a proposed rule against the authoritative forms: the `(pageId,
 * widgetId)` must name a real stored form, and `matchField` must be one of its
 * field names — or empty, which denotes the form-level catch-all default.
 */
export function isValidRuleTarget(
  forms: readonly EnumeratedForm[],
  pageId: string,
  widgetId: string,
  matchField: string,
): boolean {
  const form = findEnumeratedForm(forms, pageId, widgetId);
  if (!form) return false;
  return matchField === "" || form.fieldNames.includes(matchField);
}
