/**
 * form-entry-mapping.ts — pure server-side helpers for Phase F4
 * (first-party form submissions + submission → content-entry mapping).
 *
 * These functions are the trusted core of the submit endpoint
 * (`POST /api/forms/submit`). They take the AUTHORITATIVE field schema (read
 * from the page layout, never from the request) plus the raw submitted values,
 * and:
 *   1. validate the payload (honeypot, required fields — condition-aware),
 *   2. strip it down to known field names (drop anything not in the schema),
 *   3. optionally map it to a content-entry shape ({ title, values }).
 *
 * Rules (asserted in form-entry-mapping.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - The submitted payload is UNTRUSTED: only field `name`s present in the
 *     schema survive; everything else is discarded.
 *   - A `required` field is only enforced when it is actually VISIBLE given the
 *     payload (mirrors the F2 conditional-visibility runtime — hidden optional
 *     fields never block submit).
 */

import type { FormField, FormWidgetProps } from "./schema";
import { normalizeFormProps } from "./form-utils";

export const HONEYPOT_FIELD = "bot-field";

export type SubmissionPayload = Record<string, string>;

export type SubmissionValidation = {
  ok: boolean;
  /** Field names that are required + visible but missing/blank. */
  missing: string[];
  /** Payload reduced to known, visible field names (trimmed). */
  cleaned: SubmissionPayload;
};

export type MappedEntry = {
  /** Resolved entry title (from `mapTitleField`, else a sensible fallback). */
  title: string;
  /** content-field key → submitted value. */
  values: Record<string, string>;
};

// ---------------------------------------------------------------------------
// Visibility (mirrors F2 runtime, server-side, from the payload)
// ---------------------------------------------------------------------------

function payloadValue(payload: SubmissionPayload, name: string): string {
  const v = payload[name];
  return typeof v === "string" ? v : "";
}

/** True when a field is currently visible given the submitted payload. */
export function fieldIsVisible(field: FormField, payload: SubmissionPayload): boolean {
  const c = field.visibleWhen;
  if (!c || !c.field) return true;
  return payloadValue(payload, c.field) === c.value;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** True when the honeypot was filled (⇒ treat as spam, drop silently). */
export function isHoneypotTripped(payload: SubmissionPayload): boolean {
  return payloadValue(payload, HONEYPOT_FIELD).trim().length > 0;
}

/**
 * Validate + clean a submission against the authoritative form props. Only known
 * field names survive; required+visible fields must be non-blank.
 */
export function validateSubmission(
  props: FormWidgetProps,
  payload: SubmissionPayload,
): SubmissionValidation {
  const { fields } = normalizeFormProps(props);
  const cleaned: SubmissionPayload = {};
  const missing: string[] = [];

  for (const field of fields) {
    const visible = fieldIsVisible(field, payload);
    const raw = payloadValue(payload, field.name).trim();
    if (visible && raw) cleaned[field.name] = raw;
    if (visible && field.required && !raw && !missing.includes(field.name)) {
      missing.push(field.name);
    }
  }

  return { ok: missing.length === 0, missing, cleaned };
}

// ---------------------------------------------------------------------------
// Mapping → content entry
// ---------------------------------------------------------------------------

/** True when the form is configured to also create a content entry. */
export function formHasEntryMapping(props: FormWidgetProps): boolean {
  return normalizeFormProps(props).mapToContentType.length > 0;
}

/**
 * Map an already-cleaned submission to a content-entry shape. `fieldMap` maps
 * form field `name` → content-type field key; unmapped fields are ignored. The
 * title comes from `mapTitleField` (by form field name), falling back to the
 * first mapped value, then to a generic label.
 */
export function mapSubmissionToEntry(
  props: FormWidgetProps,
  cleaned: SubmissionPayload,
  fallbackTitle: string,
): MappedEntry {
  const { fieldMap, mapTitleField } = normalizeFormProps(props);
  const values: Record<string, string> = {};
  for (const [formName, contentKey] of Object.entries(fieldMap)) {
    const v = cleaned[formName];
    if (typeof v === "string" && v) values[contentKey] = v;
  }

  let title = mapTitleField ? (cleaned[mapTitleField] ?? "").trim() : "";
  if (!title) {
    const firstMapped = Object.keys(fieldMap)[0];
    if (firstMapped) title = (cleaned[firstMapped] ?? "").trim();
  }
  if (!title) title = fallbackTitle;

  return { title, values };
}
