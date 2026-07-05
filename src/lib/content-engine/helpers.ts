/**
 * Content Engine — pure helpers.
 *
 * No DB, no React, no Supabase, no server-only, no I/O.
 * Every function here is a pure transformation or predicate.
 */

import type {
  BindingFallbackPolicy,
  ContentFieldBinding,
  ContentFieldType,
  ContentFieldValuePayload,
  MvpContentFieldType,
} from "./types";

// ---------------------------------------------------------------------------
// Field type predicates
// ---------------------------------------------------------------------------

/** Exhaustive list of MVP content field types (used for runtime checks). */
const MVP_FIELD_TYPES: readonly MvpContentFieldType[] = [
  "text",
  "textarea",
  "richText",
  "number",
  "boolean",
  "date",
  "url",
  "media",
] as const;

/** Exhaustive list of all known content field types. */
const ALL_FIELD_TYPES: readonly ContentFieldType[] = [
  ...MVP_FIELD_TYPES,
  "email",
  "select",
  "multiSelect",
  "relation",
  "repeater",
  "gallery",
] as const;

/**
 * Returns `true` if `value` is a known MVP content field type.
 *
 * @example
 *   isMvpContentFieldType("text")    // true
 *   isMvpContentFieldType("select")  // false
 *   isMvpContentFieldType("unknown") // false
 */
export function isMvpContentFieldType(
  value: string,
): value is MvpContentFieldType {
  return (MVP_FIELD_TYPES as readonly string[]).includes(value);
}

/**
 * Returns `true` if `value` is any known `ContentFieldType` (MVP or later).
 *
 * @example
 *   isKnownContentFieldType("gallery") // true
 *   isKnownContentFieldType("freeform") // false
 */
export function isKnownContentFieldType(
  value: string,
): value is ContentFieldType {
  return (ALL_FIELD_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Content key helpers
// ---------------------------------------------------------------------------

/**
 * Normalises an arbitrary string into a valid content key.
 *
 * Steps applied in order:
 *   1. Trim whitespace.
 *   2. Convert to lowercase.
 *   3. Replace spaces and hyphens with underscores.
 *   4. Strip characters that are not `[a-z0-9_]`.
 *   5. Collapse consecutive underscores into one.
 *   6. Trim leading/trailing underscores.
 *
 * @example
 *   normalizeContentKey("Main Image") // "main_image"
 *   normalizeContentKey("Solar-Lab 2026") // "solar_lab_2026"
 *   normalizeContentKey("__foo__") // "foo"
 */
export function normalizeContentKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")       // spaces and hyphens → underscore
    .replace(/[^a-z0-9_]/g, "")   // strip any remaining unsafe chars
    .replace(/_+/g, "_")          // collapse consecutive underscores
    .replace(/^_+|_+$/g, "");     // trim leading/trailing underscores
}

/**
 * Returns `true` if `input` is a valid content key.
 *
 * Valid keys satisfy `/^[a-z][a-z0-9_]*$/`:
 *   - Start with a lowercase letter.
 *   - Contain only lowercase letters, digits, and underscores.
 *   - No leading or trailing underscores (by convention — the regex allows
 *     underscores after the first character but `normalizeContentKey` already
 *     strips them).
 *
 * @example
 *   isValidContentKey("project")       // true
 *   isValidContentKey("staff_member")  // true
 *   isValidContentKey("2project")      // false (starts with digit)
 *   isValidContentKey("")              // false
 *   isValidContentKey("main-image")    // false (hyphen not allowed)
 */
export function isValidContentKey(input: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(input);
}

/**
 * Prepare a new content-type create payload from raw editor inputs (L1 inline
 * create-CPT). Normalises the key, validates key + label, and returns either a
 * ready `{ key, label }` payload or a stable error code. Pure — the inline dialog
 * uses this for client-side validation before POSTing to the types route, which
 * applies the SAME `normalizeContentKey`/`isValidContentKey` server-side.
 */
export type PrepareContentTypeResult =
  | { ok: true; key: string; label: string }
  | { ok: false; error: "invalid_key" | "invalid_label" };

export function prepareNewContentType(rawKey: string, rawLabel: string): PrepareContentTypeResult {
  const label = (rawLabel ?? "").trim();
  if (!label) return { ok: false, error: "invalid_label" };
  // Derive the key from an explicit key, or fall back to the label.
  const source = (rawKey ?? "").trim() ? rawKey : rawLabel;
  const key = normalizeContentKey(source ?? "");
  if (!isValidContentKey(key)) return { ok: false, error: "invalid_key" };
  return { ok: true, key, label };
}

// ---------------------------------------------------------------------------
// Field value payload helpers
// ---------------------------------------------------------------------------

/**
 * Coerces a raw value from an editor input or an external source into a
 * `ContentFieldValuePayload` appropriate for the given field type.
 *
 * Only MVP field types are handled — passing a non-MVP type returns `null`.
 *
 * Coercion rules:
 *   - `text` / `textarea` / `richText` / `url` / `date`: coerced to string
 *     via `String(rawValue)`.  null/undefined → null.
 *   - `number`: `Number(rawValue)`.  NaN → null.
 *   - `boolean`: `Boolean(rawValue)`.
 *   - `media`: expects `{ kind: "media", mediaAssetId: string }`.  If the
 *     shape is wrong, returns null.
 */
export function createContentFieldValuePayload(
  fieldType: MvpContentFieldType,
  rawValue: unknown,
): ContentFieldValuePayload {
  if (rawValue === null || rawValue === undefined) return null;

  switch (fieldType) {
    case "text":
    case "textarea":
    case "richText":
    case "url":
    case "date":
      return String(rawValue);

    case "number": {
      const n = Number(rawValue);
      return Number.isNaN(n) ? null : n;
    }

    case "boolean":
      return Boolean(rawValue);

    case "media": {
      if (
        typeof rawValue === "object" &&
        rawValue !== null &&
        "kind" in rawValue &&
        (rawValue as Record<string, unknown>).kind === "media" &&
        typeof (rawValue as Record<string, unknown>).mediaAssetId === "string"
      ) {
        return rawValue as ContentFieldValuePayload;
      }
      return null;
    }

    default: {
      // Exhaustiveness guard — non-MVP field types are not handled here.
      // TypeScript will error if a new MvpContentFieldType is added without
      // a case above.
      const _exhaustive: never = fieldType;
      void _exhaustive;
      return null;
    }
  }
}

// ---------------------------------------------------------------------------
// Widget prop → field type inference
// ---------------------------------------------------------------------------

/**
 * Infers the most appropriate `ContentFieldType` for a widget prop, given
 * the widget's type and the prop name.
 *
 * Used by the editor-first binding flow to suggest a field type when an
 * author binds a widget prop to a new content field — reducing friction so
 * the author rarely needs to pick a type manually.
 *
 * Widget types recognised: `"hero"`, `"richText"`, `"image"`, `"cta"`.
 * These match the `WidgetType` union in `src/lib/grid-cms/schema.ts`.
 *
 * Returns `undefined` when the combination is not in the mapping — callers
 * should fall back to prompting the author.
 *
 * @example
 *   deriveFieldTypeFromWidgetProp("hero", "heading")            // "text"
 *   deriveFieldTypeFromWidgetProp("hero", "subheading")         // "textarea"
 *   deriveFieldTypeFromWidgetProp("hero", "ctaHref")            // "url"
 *   deriveFieldTypeFromWidgetProp("hero", "backgroundMediaAssetId") // "media"
 *   deriveFieldTypeFromWidgetProp("richText", "html")           // "richText"
 *   deriveFieldTypeFromWidgetProp("image", "mediaAssetId")      // "media"
 *   deriveFieldTypeFromWidgetProp("cta", "body")                // "textarea"
 *   deriveFieldTypeFromWidgetProp("cta", "buttonHref")          // "url"
 *   deriveFieldTypeFromWidgetProp("hero", "nonexistent")        // undefined
 */
export function deriveFieldTypeFromWidgetProp(
  widgetType: string,
  propPath: string,
): MvpContentFieldType | undefined {
  type PropMap = Partial<Record<string, MvpContentFieldType>>;

  const heroMap: PropMap = {
    heading: "text",
    subheading: "textarea",
    ctaLabel: "text",
    ctaHref: "url",
    backgroundImageUrl: "url",
    backgroundMediaAssetId: "media",
    // overlayOpacity is a number but rarely bound to a content field
    overlayOpacity: "number",
  };

  const richTextMap: PropMap = {
    html: "richText",
  };

  const imageMap: PropMap = {
    src: "url",
    alt: "text",
    caption: "text",
    mediaAssetId: "media",
    // aspectRatio / objectFit are enum strings; not typically bound
  };

  const ctaMap: PropMap = {
    heading: "text",
    body: "textarea",
    buttonLabel: "text",
    buttonHref: "url",
  };

  const widgetMaps: Partial<Record<string, PropMap>> = {
    hero: heroMap,
    richText: richTextMap,
    image: imageMap,
    cta: ctaMap,
  };

  return widgetMaps[widgetType]?.[propPath];
}

// ---------------------------------------------------------------------------
// Binding key
// ---------------------------------------------------------------------------

/**
 * Builds a stable string key for a `ContentFieldBinding` that uniquely
 * identifies a binding within a page or template.
 *
 * Format: `"${scope}:${widgetId}:${propPath}"`
 *
 * Where `scope` is:
 *   - `"t:${templateId}"` when `binding.templateId` is set.
 *   - `"p:${pageId}"` when `binding.pageId` is set.
 *   - `"unknown"` when neither is set (in-memory draft binding).
 *
 * Used to build the `bindings` map on `ContentRenderingContext` so the
 * renderer can look up bindings in O(1) per widget prop.
 *
 * @example
 *   buildBindingKey({ templateId: "abc", widgetId: "w1", propPath: "heading" })
 *   // "t:abc:w1:heading"
 *
 *   buildBindingKey({ pageId: "xyz", widgetId: "w2", propPath: "html" })
 *   // "p:xyz:w2:html"
 */
export function buildBindingKey(binding: ContentFieldBinding): string {
  let scope: string;
  if (binding.templateId) {
    scope = `t:${binding.templateId}`;
  } else if (binding.pageId) {
    scope = `p:${binding.pageId}`;
  } else {
    scope = "unknown";
  }
  return `${scope}:${binding.widgetId}:${binding.propPath}`;
}

// ---------------------------------------------------------------------------
// Fallback policy
// ---------------------------------------------------------------------------

/**
 * Resolves the effective fallback policy for a binding.
 *
 * Returns the binding's explicit `fallbackPolicy` if set; otherwise defaults
 * to `"literal"` (use the widget's literal prop when no entry value exists).
 *
 * @example
 *   resolveLiteralFallbackPolicy({ widgetId: "w1", propPath: "heading" })
 *   // "literal"
 *
 *   resolveLiteralFallbackPolicy({ widgetId: "w1", propPath: "heading", fallbackPolicy: "hide" })
 *   // "hide"
 */
export function resolveLiteralFallbackPolicy(
  binding: Pick<ContentFieldBinding, "fallbackPolicy">,
): BindingFallbackPolicy {
  return binding.fallbackPolicy ?? "literal";
}
