/**
 * form-submit-v2.ts — Form v2 submission assembly + validation (Phase F, pure).
 *
 * The server "trust the layout, not the request" core, generalized from the
 * legacy single-widget form to a `formContainer` subtree. Given the AUTHORITATIVE
 * container props (from the PUBLISHED layout) and a raw request body, this:
 *   1. enumerates the v2 field schema (via form-enumeration-v2),
 *   2. validates required + format + option membership,
 *   3. strips any keys the request supplied that are not in the schema,
 * and returns either the clean data map or per-field errors.
 *
 * Pure: no DB, no request parsing, no I/O. The route handler (a follow-on slice)
 * parses the body into a `RawFormBody` and persists the returned `data`.
 */

import {
  enumerateFormV2Fields,
  type EnumeratedFormV2Field,
} from "./form-enumeration-v2";

/** A parsed request body: each key maps to a single value or a list (multi-select). */
export type RawFormBody = Record<string, string | string[] | undefined>;

export type FormV2ValidationError = { key: string; code: string };

export type FormV2SubmitResult =
  | { ok: true; formId: string; data: Record<string, string | string[]> }
  | { ok: false; formId: string; errors: FormV2ValidationError[] };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function firstValue(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v.length > 0 ? String(v[0] ?? "") : "";
  return typeof v === "string" ? v : "";
}

function listValues(v: string | string[] | undefined): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x ?? "")).filter((x) => x !== "");
  if (typeof v === "string" && v !== "") return [v];
  return [];
}

function isEmpty(v: string | string[] | undefined): boolean {
  if (Array.isArray(v)) return v.filter((x) => String(x ?? "").trim() !== "").length === 0;
  return typeof v !== "string" || v.trim() === "";
}

function optionValues(field: EnumeratedFormV2Field): Set<string> {
  return new Set((field.options ?? []).map((o) => o.value));
}

/**
 * Validate + assemble one submission against a form container's authoritative
 * schema. Unknown request keys are dropped (never stored). Pure.
 */
export function assembleFormV2Submission(
  containerProps: unknown,
  body: RawFormBody,
): FormV2SubmitResult {
  const { formId, fields } = enumerateFormV2Fields(containerProps);
  const data: Record<string, string | string[]> = {};
  const errors: FormV2ValidationError[] = [];

  for (const field of fields) {
    const raw = body[field.key];

    // Required check (applies to every data kind).
    if (field.required && isEmpty(raw)) {
      errors.push({ key: field.key, code: "required" });
      continue;
    }
    // Optional + empty ⇒ omit from data (nothing to validate/store).
    if (isEmpty(raw)) continue;

    switch (field.kind) {
      case "email": {
        const value = firstValue(raw).trim();
        if (!EMAIL_RE.test(value)) errors.push({ key: field.key, code: "email" });
        else data[field.key] = value;
        break;
      }
      case "number": {
        const value = firstValue(raw).trim();
        if (!Number.isFinite(Number(value))) errors.push({ key: field.key, code: "number" });
        else data[field.key] = value;
        break;
      }
      case "date": {
        const value = firstValue(raw).trim();
        if (Number.isNaN(Date.parse(value))) errors.push({ key: field.key, code: "date" });
        else data[field.key] = value;
        break;
      }
      case "select":
      case "radio": {
        const value = firstValue(raw).trim();
        const allowed = optionValues(field);
        if (allowed.size > 0 && !allowed.has(value)) errors.push({ key: field.key, code: "option" });
        else data[field.key] = value;
        break;
      }
      case "checkbox": {
        const allowed = optionValues(field);
        if (allowed.size > 0) {
          // Checkbox group: keep only values that are real options.
          const chosen = listValues(raw).filter((v) => allowed.has(v));
          if (field.required && chosen.length === 0) {
            errors.push({ key: field.key, code: "required" });
          } else if (chosen.length > 0) {
            data[field.key] = chosen;
          }
        } else {
          // Single boolean checkbox.
          data[field.key] = firstValue(raw).trim() || "on";
        }
        break;
      }
      default: {
        // text | phone | textarea | hidden — store the trimmed scalar.
        data[field.key] = firstValue(raw).trim();
      }
    }
  }

  if (errors.length > 0) return { ok: false, formId, errors };
  return { ok: true, formId, data };
}
