/**
 * Content Engine — pure assertion tests.
 *
 * No test framework.  Run with:
 *
 *   npx tsx src/lib/content-engine/helpers.assertions.ts
 *
 * Each assertion calls `assert()` which throws on failure.  A clean run
 * prints "All content-engine helper assertions passed." and exits 0.
 *
 * No DB, no React, no Supabase, no server-only, no I/O.
 */

import {
  buildBindingKey,
  createContentFieldValuePayload,
  deriveFieldTypeFromWidgetProp,
  isKnownContentFieldType,
  isMvpContentFieldType,
  isValidContentKey,
  normalizeContentKey,
  prepareNewContentType,
  resolveLiteralFallbackPolicy,
} from "./helpers";
import type { ContentFieldBinding } from "./types";

// ---------------------------------------------------------------------------
// Minimal assertion helper
// ---------------------------------------------------------------------------

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    passCount++;
  } else {
    failCount++;
    console.error(`FAIL: ${message}`);
  }
}

function assertEquals<T>(actual: T, expected: T, message: string): void {
  if (actual === expected) {
    passCount++;
  } else {
    failCount++;
    console.error(
      `FAIL: ${message}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`,
    );
  }
}

// ---------------------------------------------------------------------------
// isMvpContentFieldType
// ---------------------------------------------------------------------------

assert(isMvpContentFieldType("text"), "text is MVP");
assert(isMvpContentFieldType("textarea"), "textarea is MVP");
assert(isMvpContentFieldType("richText"), "richText is MVP");
assert(isMvpContentFieldType("number"), "number is MVP");
assert(isMvpContentFieldType("boolean"), "boolean is MVP");
assert(isMvpContentFieldType("date"), "date is MVP");
assert(isMvpContentFieldType("url"), "url is MVP");
assert(isMvpContentFieldType("media"), "media is MVP");

assert(!isMvpContentFieldType("email"), "email is NOT MVP");
assert(!isMvpContentFieldType("select"), "select is NOT MVP");
assert(!isMvpContentFieldType("multiSelect"), "multiSelect is NOT MVP");
assert(!isMvpContentFieldType("relation"), "relation is NOT MVP");
assert(!isMvpContentFieldType("repeater"), "repeater is NOT MVP");
assert(!isMvpContentFieldType("gallery"), "gallery is NOT MVP");
assert(!isMvpContentFieldType(""), "empty string is NOT MVP");
assert(!isMvpContentFieldType("TEXT"), "uppercase TEXT is NOT MVP");
assert(!isMvpContentFieldType("unknown"), "unknown is NOT MVP");

// ---------------------------------------------------------------------------
// isKnownContentFieldType
// ---------------------------------------------------------------------------

assert(isKnownContentFieldType("text"), "text is known");
assert(isKnownContentFieldType("email"), "email is known");
assert(isKnownContentFieldType("select"), "select is known");
assert(isKnownContentFieldType("multiSelect"), "multiSelect is known");
assert(isKnownContentFieldType("relation"), "relation is known");
assert(isKnownContentFieldType("repeater"), "repeater is known");
assert(isKnownContentFieldType("gallery"), "gallery is known");

assert(!isKnownContentFieldType("freeform"), "freeform is unknown");
assert(!isKnownContentFieldType(""), "empty string is unknown");
assert(!isKnownContentFieldType("MEDIA"), "MEDIA uppercase is unknown");

// ---------------------------------------------------------------------------
// normalizeContentKey
// ---------------------------------------------------------------------------

assertEquals(normalizeContentKey("project"), "project", "simple key unchanged");
assertEquals(normalizeContentKey("Main Image"), "main_image", "spaces → underscore + lowercase");
assertEquals(normalizeContentKey("Solar-Lab 2026"), "solar_lab_2026", "hyphens + spaces → underscore");
assertEquals(normalizeContentKey("  staff member  "), "staff_member", "trim whitespace");
assertEquals(normalizeContentKey("__foo__"), "foo", "trim leading/trailing underscores");
assertEquals(normalizeContentKey("café"), "caf", "strip non-ASCII");
assertEquals(normalizeContentKey("hello___world"), "hello_world", "collapse consecutive underscores");
assertEquals(normalizeContentKey("A B C"), "a_b_c", "uppercase → lowercase");
assertEquals(normalizeContentKey("123abc"), "123abc", "leading digit preserved (normalizer doesn't validate)");
assertEquals(normalizeContentKey(""), "", "empty string returns empty");
assertEquals(normalizeContentKey("---"), "", "all hyphens → empty after stripping");

// ---------------------------------------------------------------------------
// isValidContentKey
// ---------------------------------------------------------------------------

assert(isValidContentKey("project"), "project is valid");
assert(isValidContentKey("staff_member"), "staff_member is valid");
assert(isValidContentKey("article2024"), "article2024 is valid");
assert(isValidContentKey("a"), "single letter is valid");
assert(isValidContentKey("abc_def_ghi"), "multiple underscores valid");

assert(!isValidContentKey(""), "empty string is invalid");
assert(!isValidContentKey("2project"), "leading digit is invalid");
assert(!isValidContentKey("main-image"), "hyphen is invalid");
assert(!isValidContentKey("Main"), "uppercase is invalid");
assert(!isValidContentKey("_foo"), "leading underscore is invalid");
assert(!isValidContentKey("foo bar"), "space is invalid");
assert(!isValidContentKey("café"), "non-ASCII is invalid");

// ---------------------------------------------------------------------------
// prepareNewContentType (L1 inline create-CPT)
// ---------------------------------------------------------------------------

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
assert(eq(prepareNewContentType("project", "Projects"), { ok: true, key: "project", label: "Projects" }), "explicit key + label");
assert(eq(prepareNewContentType("", "Staff Member"), { ok: true, key: "staff_member", label: "Staff Member" }), "key derived from label when blank");
assert(eq(prepareNewContentType("Solar-Lab 2026", "Solar Lab"), { ok: true, key: "solar_lab_2026", label: "Solar Lab" }), "key normalised from messy input");
assert(eq(prepareNewContentType("project", "   "), { ok: false, error: "invalid_label" }), "blank label rejected");
assert(eq(prepareNewContentType("123", "Numbers"), { ok: false, error: "invalid_key" }), "explicit invalid key (leading digit) rejected, not silently changed");
assert(eq(prepareNewContentType("---", "###"), { ok: false, error: "invalid_key" }), "no usable key after normalisation");
assert(eq(prepareNewContentType("  Projects  ", "Projects"), { ok: true, key: "projects", label: "Projects" }), "key trimmed + lowercased");

// ---------------------------------------------------------------------------
// createContentFieldValuePayload
// ---------------------------------------------------------------------------

// text
assertEquals(createContentFieldValuePayload("text", "hello"), "hello", "text: string passthrough");
assertEquals(createContentFieldValuePayload("text", 42), "42", "text: number coerced to string");
assertEquals(createContentFieldValuePayload("text", null), null, "text: null → null");
assertEquals(createContentFieldValuePayload("text", undefined), null, "text: undefined → null");

// textarea
assertEquals(createContentFieldValuePayload("textarea", "line1\nline2"), "line1\nline2", "textarea: multiline preserved");

// richText
assertEquals(createContentFieldValuePayload("richText", "<p>hi</p>"), "<p>hi</p>", "richText: HTML string");

// url
assertEquals(createContentFieldValuePayload("url", "https://example.com"), "https://example.com", "url: absolute");
assertEquals(createContentFieldValuePayload("url", "/about"), "/about", "url: relative root");

// date
assertEquals(createContentFieldValuePayload("date", "2026-05-25"), "2026-05-25", "date: ISO date string");

// number
assertEquals(createContentFieldValuePayload("number", 42), 42, "number: integer");
assertEquals(createContentFieldValuePayload("number", 3.14), 3.14, "number: float");
assertEquals(createContentFieldValuePayload("number", "7"), 7, "number: string coerced");
assertEquals(createContentFieldValuePayload("number", "abc"), null, "number: NaN → null");
assertEquals(createContentFieldValuePayload("number", null), null, "number: null → null");

// boolean
assertEquals(createContentFieldValuePayload("boolean", true), true, "boolean: true");
assertEquals(createContentFieldValuePayload("boolean", false), false, "boolean: false");
assertEquals(createContentFieldValuePayload("boolean", 1), true, "boolean: 1 → true");
assertEquals(createContentFieldValuePayload("boolean", 0), false, "boolean: 0 → false");

// media — valid ref
const mediaRef = { kind: "media" as const, mediaAssetId: "uuid-123" };
const mediaResult = createContentFieldValuePayload("media", mediaRef);
assertEquals(
  JSON.stringify(mediaResult),
  JSON.stringify(mediaRef),
  "media: valid ref passes through",
);

// media — invalid shape
assertEquals(createContentFieldValuePayload("media", "not-an-object"), null, "media: string is invalid");
assertEquals(createContentFieldValuePayload("media", { kind: "other", mediaAssetId: "x" }), null, "media: wrong kind is invalid");
assertEquals(createContentFieldValuePayload("media", { kind: "media", mediaAssetId: 123 }), null, "media: non-string id is invalid");
assertEquals(createContentFieldValuePayload("media", null), null, "media: null → null");

// ---------------------------------------------------------------------------
// deriveFieldTypeFromWidgetProp
// ---------------------------------------------------------------------------

// hero
assertEquals(deriveFieldTypeFromWidgetProp("hero", "heading"), "text", "hero.heading → text");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "subheading"), "textarea", "hero.subheading → textarea");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "ctaLabel"), "text", "hero.ctaLabel → text");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "ctaHref"), "url", "hero.ctaHref → url");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "backgroundImageUrl"), "url", "hero.backgroundImageUrl → url");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "backgroundMediaAssetId"), "media", "hero.backgroundMediaAssetId → media");
assertEquals(deriveFieldTypeFromWidgetProp("hero", "overlayOpacity"), "number", "hero.overlayOpacity → number");

// richText
assertEquals(deriveFieldTypeFromWidgetProp("richText", "html"), "richText", "richText.html → richText");

// image
assertEquals(deriveFieldTypeFromWidgetProp("image", "src"), "url", "image.src → url");
assertEquals(deriveFieldTypeFromWidgetProp("image", "alt"), "text", "image.alt → text");
assertEquals(deriveFieldTypeFromWidgetProp("image", "caption"), "text", "image.caption → text");
assertEquals(deriveFieldTypeFromWidgetProp("image", "mediaAssetId"), "media", "image.mediaAssetId → media");

// cta
assertEquals(deriveFieldTypeFromWidgetProp("cta", "heading"), "text", "cta.heading → text");
assertEquals(deriveFieldTypeFromWidgetProp("cta", "body"), "textarea", "cta.body → textarea");
assertEquals(deriveFieldTypeFromWidgetProp("cta", "buttonLabel"), "text", "cta.buttonLabel → text");
assertEquals(deriveFieldTypeFromWidgetProp("cta", "buttonHref"), "url", "cta.buttonHref → url");

// unknown widget / prop
assertEquals(deriveFieldTypeFromWidgetProp("hero", "nonexistent"), undefined, "unknown prop → undefined");
assertEquals(deriveFieldTypeFromWidgetProp("unknown_widget", "heading"), undefined, "unknown widget → undefined");
assertEquals(deriveFieldTypeFromWidgetProp("", ""), undefined, "empty widget+prop → undefined");

// ---------------------------------------------------------------------------
// buildBindingKey
// ---------------------------------------------------------------------------

const bindingWithTemplate: ContentFieldBinding = {
  templateId: "tmpl-abc",
  widgetId: "widget-1",
  propPath: "heading",
};
assertEquals(buildBindingKey(bindingWithTemplate), "t:tmpl-abc:widget-1:heading", "template-scoped binding key");

const bindingWithPage: ContentFieldBinding = {
  pageId: "page-xyz",
  widgetId: "widget-2",
  propPath: "html",
};
assertEquals(buildBindingKey(bindingWithPage), "p:page-xyz:widget-2:html", "page-scoped binding key");

const draftBinding: ContentFieldBinding = {
  widgetId: "widget-3",
  propPath: "src",
};
assertEquals(buildBindingKey(draftBinding), "unknown:widget-3:src", "draft binding key (no scope)");

// templateId takes precedence over pageId when both are somehow set
const bothSet: ContentFieldBinding = {
  templateId: "tmpl-1",
  pageId: "page-1",
  widgetId: "w",
  propPath: "p",
};
assertEquals(buildBindingKey(bothSet), "t:tmpl-1:w:p", "templateId takes precedence over pageId");

// ---------------------------------------------------------------------------
// resolveLiteralFallbackPolicy
// ---------------------------------------------------------------------------

assertEquals(resolveLiteralFallbackPolicy({}), "literal", "no policy → literal default");
assertEquals(resolveLiteralFallbackPolicy({ fallbackPolicy: "literal" }), "literal", "explicit literal");
assertEquals(resolveLiteralFallbackPolicy({ fallbackPolicy: "hide" }), "hide", "explicit hide");

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

const total = passCount + failCount;
if (failCount > 0) {
  console.error(`\n${failCount} of ${total} assertions FAILED.`);
  process.exit(1);
} else {
  console.log(`All ${total} content-engine helper assertions passed.`);
}
