/**
 * testimonial-utils.ts — pure helpers for the `testimonial` leaf widget (X7O-B).
 *
 * A Testimonial is a single static quote block (NOT a carousel, NOT a list). It
 * is NOT a Design Unit and NOT a Container Widget — no nested layouts, no raw RGL.
 *
 * Rules (enforced here, asserted in testimonial.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - All text fields coerced to strings and length-capped.
 *   - `mediaAssetId` preferred for the avatar; raw `imageUrl` accepted only when
 *     it is safe http/https (unsafe schemes dropped to undefined).
 *   - variant / align fall back to safe defaults; `showQuoteMark` is a boolean.
 */

import type {
  TestimonialAlign,
  TestimonialVariant,
  TestimonialWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const TESTIMONIAL_VARIANTS = ["quote", "card", "spotlight"] as const;
export const TESTIMONIAL_ALIGNS = ["start", "center", "end"] as const;

const MAX_QUOTE_LENGTH = 1000;
const MAX_AUTHOR_NAME_LENGTH = 120;
const MAX_AUTHOR_ROLE_LENGTH = 160;
const MAX_URL_LENGTH = 2000;

const DEFAULT_VARIANT: TestimonialVariant = "card";
const DEFAULT_ALIGN: TestimonialAlign = "center";

export type NormalizedTestimonialProps = {
  quote: string;
  authorName?: string;
  authorRole?: string;
  mediaAssetId?: string | null;
  imageUrl?: string;
  variant: TestimonialVariant;
  align: TestimonialAlign;
  showQuoteMark: boolean;
};

// ---------------------------------------------------------------------------
// Coercion / sanitisation
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeMediaAssetId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Returns a safe http/https URL, or undefined when unsafe/empty. Pure. */
export function safeTestimonialUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  const compact = s.replace(/[\s -]/g, "").toLowerCase();
  if (/^(javascript|data|vbscript|file|blob):/.test(compact)) return undefined;
  if (/^https?:\/\//i.test(s)) return s.length > MAX_URL_LENGTH ? s.slice(0, MAX_URL_LENGTH) : s;
  return undefined;
}

function normalizeVariant(value: unknown): TestimonialVariant {
  return TESTIMONIAL_VARIANTS.includes(value as TestimonialVariant)
    ? (value as TestimonialVariant)
    : DEFAULT_VARIANT;
}

function normalizeAlign(value: unknown): TestimonialAlign {
  return TESTIMONIAL_ALIGNS.includes(value as TestimonialAlign)
    ? (value as TestimonialAlign)
    : DEFAULT_ALIGN;
}

// ---------------------------------------------------------------------------
// Normalization (never mutates input)
// ---------------------------------------------------------------------------

export function normalizeTestimonialProps(props: unknown): NormalizedTestimonialProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<TestimonialWidgetProps>)
      : {};

  const authorName = coerceString(raw.authorName, MAX_AUTHOR_NAME_LENGTH);
  const authorRole = coerceString(raw.authorRole, MAX_AUTHOR_ROLE_LENGTH);
  const imageUrl = safeTestimonialUrl(raw.imageUrl);

  return {
    quote: coerceString(raw.quote, MAX_QUOTE_LENGTH),
    ...(authorName ? { authorName } : {}),
    ...(authorRole ? { authorRole } : {}),
    mediaAssetId: normalizeMediaAssetId(raw.mediaAssetId),
    ...(imageUrl ? { imageUrl } : {}),
    variant: normalizeVariant(raw.variant),
    align: normalizeAlign(raw.align),
    // Default-on: only an explicit `false` disables the quote mark.
    showQuoteMark: raw.showQuoteMark !== false,
  };
}

// ---------------------------------------------------------------------------
// Mutation helpers (pure; never mutate input)
// ---------------------------------------------------------------------------

export function setTestimonialField(
  props: TestimonialWidgetProps,
  patch: Partial<
    Pick<
      TestimonialWidgetProps,
      | "quote"
      | "authorName"
      | "authorRole"
      | "mediaAssetId"
      | "imageUrl"
      | "variant"
      | "align"
      | "showQuoteMark"
    >
  >,
): TestimonialWidgetProps {
  const normalized = normalizeTestimonialProps(props);
  const next: NormalizedTestimonialProps = { ...normalized };

  if (patch.quote !== undefined) next.quote = coerceString(patch.quote, MAX_QUOTE_LENGTH);
  if (patch.authorName !== undefined) {
    const v = coerceString(patch.authorName, MAX_AUTHOR_NAME_LENGTH);
    if (v) next.authorName = v;
    else delete next.authorName;
  }
  if (patch.authorRole !== undefined) {
    const v = coerceString(patch.authorRole, MAX_AUTHOR_ROLE_LENGTH);
    if (v) next.authorRole = v;
    else delete next.authorRole;
  }
  if (patch.mediaAssetId !== undefined) next.mediaAssetId = normalizeMediaAssetId(patch.mediaAssetId);
  if (patch.imageUrl !== undefined) {
    const safe = safeTestimonialUrl(patch.imageUrl);
    if (safe) next.imageUrl = safe;
    else delete next.imageUrl;
  }
  if (patch.variant !== undefined) next.variant = normalizeVariant(patch.variant);
  if (patch.align !== undefined) next.align = normalizeAlign(patch.align);
  if (patch.showQuoteMark !== undefined) next.showQuoteMark = patch.showQuoteMark === true;

  return next;
}

export function clearTestimonialImage(
  props: TestimonialWidgetProps,
): TestimonialWidgetProps {
  const normalized = normalizeTestimonialProps(props);
  const { imageUrl: _imageUrl, ...rest } = normalized;
  return { ...rest, mediaAssetId: null };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget)
// ---------------------------------------------------------------------------

export function createDefaultTestimonialProps(): TestimonialWidgetProps {
  return {
    quote: "",
    mediaAssetId: null,
    variant: DEFAULT_VARIANT,
    align: DEFAULT_ALIGN,
    showQuoteMark: true,
  };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helpers (static literals only).
// ---------------------------------------------------------------------------

export function getTestimonialAlignClass(align: TestimonialAlign): string {
  switch (align) {
    case "start":
      return "text-start items-start";
    case "end":
      return "text-end items-end";
    case "center":
    default:
      return "text-center items-center";
  }
}
