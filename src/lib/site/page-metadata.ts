/**
 * page-metadata.ts — build public-page SEO metadata (Phase P1).
 *
 * Produces a Next `Metadata` object with a canonical URL + Open Graph fields
 * from a page/entry's title, description and path. Pure given a base URL
 * (asserted via the returned shape in page-metadata.assertions.ts).
 */

import type { Metadata } from "next";
import { absoluteUrl } from "./site-url";
import { sanitizeHref } from "@/lib/grid-cms/wrapper-link";
import { he } from "@/lib/i18n/he";

export type PublicMetadataInput = {
  title: string;
  description?: string | null;
  /** Path relative to the site root, e.g. "/" or "/projects/x". */
  path: string;
  baseUrl: string;
  /** Per-page Open Graph image (#19): a relative `/…` path or an http(s) URL. */
  ogImage?: string | null;
};

/**
 * Sanitise a per-page OG image to a relative path or an http(s) URL (via the
 * shared href allowlist), rejecting anchors / mailto / tel / unsafe schemes that
 * `sanitizeHref` permits but make no sense for an image. Pure.
 */
export function normalizeOgImage(raw: unknown): string | null {
  const href = sanitizeHref(raw);
  if (!href) return null;
  return href.startsWith("/") || href.startsWith("http") ? href : null;
}

export function buildPublicMetadata({ title, description, path, baseUrl, ogImage }: PublicMetadataInput): Metadata {
  const canonical = absoluteUrl(baseUrl, path);
  const desc = description?.trim() || undefined;
  // OG images must be absolute; resolve a relative path against the base URL.
  const image = normalizeOgImage(ogImage);
  const absImage = image ? (image.startsWith("http") ? image : absoluteUrl(baseUrl, image)) : undefined;
  return {
    title,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title,
      description: desc,
      url: canonical,
      type: "website",
      siteName: he.site.defaultTitle,
      locale: "he_IL",
      ...(absImage ? { images: [{ url: absImage }] } : {}),
    },
  };
}
