/**
 * scoped-css.ts — D6 scoped custom CSS via an in-house allowlist parser (M5 #17).
 *
 * Lets an author add a few CSS declarations to a widget WITHOUT opening a raw-CSS
 * hole. The parser is safe by construction:
 *   - declarations only (no selectors, no `@rules`, no `{}` blocks) — applied as
 *     INLINE STYLE on the widget wrapper, so they can only ever affect that one
 *     element (truly "scoped"); they cannot target other elements or the page;
 *   - the PROPERTY must be on a curated allowlist of visual properties;
 *   - the VALUE is rejected if it contains anything that could fetch a resource
 *     or break out (`url(`, `expression`, `javascript:`, `@`, `<`/`>`, comments,
 *     braces). React's inline-style application never executes JS, and there is
 *     no `<style>` tag, so there is no CSS-injection surface.
 *
 * Pure: no React, no DOM, no Supabase, no Hebrew. The renderer parses the stored
 * (already-canonicalised) string and applies the result as inline style.
 */

/** Curated set of safe, purely-visual CSS properties (kebab-case). */
const ALLOWED_PROPERTIES: ReadonlySet<string> = new Set([
  "color",
  "background-color",
  "opacity",
  "border",
  "border-color",
  "border-width",
  "border-style",
  "border-radius",
  "box-shadow",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-decoration",
  "text-transform",
  "width",
  "min-width",
  "max-width",
  "height",
  "min-height",
  "max-height",
  "display",
  "gap",
  "align-items",
  "justify-content",
  "flex-direction",
  "filter",
]);

export const MAX_SCOPED_CSS_DECLARATIONS = 24;
const MAX_VALUE_LENGTH = 120;
const MAX_INPUT_LENGTH = 2000;

// Anything in a value that could fetch a resource, break out, or smuggle code.
const UNSAFE_VALUE = /url\(|expression|javascript:|[<>@{}]|\/\*|\*\/|;/i;

export type ScopedCssDeclaration = { prop: string; value: string };

export type ScopedCssResult = {
  /** Accepted declarations (allowlisted property + safe value), in input order. */
  declarations: ScopedCssDeclaration[];
  /** How many declarations were dropped (unknown property or unsafe value). */
  rejected: number;
};

/** Parse a raw `prop: value; prop: value` string into allowlisted declarations. */
export function parseScopedCss(raw: unknown): ScopedCssResult {
  if (typeof raw !== "string") return { declarations: [], rejected: 0 };
  const input = raw.slice(0, MAX_INPUT_LENGTH);

  const declarations: ScopedCssDeclaration[] = [];
  const seen = new Set<string>();
  let rejected = 0;

  for (const chunk of input.split(";")) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) {
      rejected++;
      continue;
    }
    const prop = trimmed.slice(0, colon).trim().toLowerCase();
    const value = trimmed.slice(colon + 1).trim();

    if (
      !ALLOWED_PROPERTIES.has(prop) ||
      !value ||
      value.length > MAX_VALUE_LENGTH ||
      UNSAFE_VALUE.test(value) ||
      declarations.length >= MAX_SCOPED_CSS_DECLARATIONS
    ) {
      rejected++;
      continue;
    }
    if (seen.has(prop)) {
      rejected++; // last-wins would surprise; keep the first, drop dupes
      continue;
    }
    seen.add(prop);
    declarations.push({ prop, value });
  }

  return { declarations, rejected };
}

/** Re-serialise accepted declarations to a canonical `prop: value; …` string. */
export function serializeScopedCss(declarations: readonly ScopedCssDeclaration[]): string {
  return declarations.map((d) => `${d.prop}: ${d.value}`).join("; ");
}

/**
 * Canonicalise a raw custom-CSS string to only its allowlisted declarations (for
 * storage), or `undefined` when nothing survives. Idempotent: parsing the output
 * yields the same declarations.
 */
export function normalizeScopedCss(raw: unknown): string | undefined {
  const { declarations } = parseScopedCss(raw);
  return declarations.length ? serializeScopedCss(declarations) : undefined;
}

const KEBAB = /-([a-z])/g;

/** Convert allowlisted declarations into a React inline-style object (camelCase keys). */
export function scopedCssToStyle(raw: unknown): Record<string, string> | undefined {
  const { declarations } = parseScopedCss(raw);
  if (!declarations.length) return undefined;
  const style: Record<string, string> = {};
  for (const { prop, value } of declarations) {
    const camel = prop.replace(KEBAB, (_, c: string) => c.toUpperCase());
    style[camel] = value;
  }
  return style;
}
