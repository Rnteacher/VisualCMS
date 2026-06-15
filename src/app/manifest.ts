/**
 * manifest.webmanifest (Phase P1) — minimal web app manifest for the public
 * site (installability + theming hints). Static defaults; per-project theming
 * can be layered later when projects ship.
 */

import type { MetadataRoute } from "next";
import { he } from "@/lib/i18n/he";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: he.site.defaultTitle,
    short_name: he.site.defaultTitle,
    description: he.site.defaultDescription,
    start_url: "/",
    display: "standalone",
    lang: "he",
    dir: "rtl",
    background_color: "#f8f7f4",
    theme_color: "#2c5f50",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
