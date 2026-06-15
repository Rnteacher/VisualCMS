/**
 * page-metadata.ts — build public-page SEO metadata (Phase P1).
 *
 * Produces a Next `Metadata` object with a canonical URL + Open Graph fields
 * from a page/entry's title, description and path. Pure given a base URL
 * (asserted via the returned shape in page-metadata.assertions.ts).
 */

import type { Metadata } from "next";
import { absoluteUrl } from "./site-url";
import { he } from "@/lib/i18n/he";

export type PublicMetadataInput = {
  title: string;
  description?: string | null;
  /** Path relative to the site root, e.g. "/" or "/projects/x". */
  path: string;
  baseUrl: string;
};

export function buildPublicMetadata({ title, description, path, baseUrl }: PublicMetadataInput): Metadata {
  const canonical = absoluteUrl(baseUrl, path);
  const desc = description?.trim() || undefined;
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
    },
  };
}
