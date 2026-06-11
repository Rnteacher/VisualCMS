/**
 * MapWidget — public renderer for the `map` leaf widget (X7O-D).
 *
 * RGL-free, SSR-safe, ZERO client JS (no map SDK, no scripts). The iframe `src`
 * is produced ONLY by `sanitizeMapEmbedUrl`, a strict https host/path allowlist
 * that fails closed — raw <iframe> markup and dangerous schemes can never pass,
 * and an unsupported/invalid URL renders a safe placeholder instead of an iframe.
 *
 * iframe hardening: a narrow `sandbox` keeps the embed contained while still
 * letting the provider's interactive map render. NOTE: a fully-restrictive
 * sandbox (no tokens) blanks Google/OSM maps because they need scripts +
 * same-origin XHR; so we grant the minimum needed tokens. `referrerPolicy`,
 * `loading="lazy"`, and a meaningful `title` are always set.
 */

import type { MapWidgetProps } from "@/lib/grid-cms/schema";
import {
  getMapAspectClass,
  normalizeMapProps,
  sanitizeMapEmbedUrl,
} from "@/lib/grid-cms/map-utils";
import { he } from "@/lib/i18n/he";

const mapT = he.admin.pages.detail.structuredEditor.widgetEditor.map;

// Minimum tokens required for an interactive provider map to render while still
// blocking top-level navigation, forms, and pointer-lock from the embedded doc.
const MAP_SANDBOX = "allow-scripts allow-same-origin allow-popups";

export function MapWidget({ props }: { props: MapWidgetProps }) {
  const normalized = normalizeMapProps(props);
  const safeSrc = sanitizeMapEmbedUrl(normalized.embedUrl);
  const aspectClass = getMapAspectClass(normalized.aspectRatio);
  const title = normalized.title.trim() || mapT.defaultTitle;

  if (!safeSrc) {
    return (
      <div
        data-widget="map"
        data-widget-type="map"
        className={`flex w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f8fafc)] px-4 text-center ${aspectClass}`}
      >
        <span className="text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {mapT.placeholder}
        </span>
      </div>
    );
  }

  return (
    <div
      data-widget="map"
      data-widget-type="map"
      className={`w-full overflow-hidden rounded-lg border border-[var(--cms-color-border,#e5e7eb)] ${aspectClass}`}
    >
      <iframe
        src={safeSrc}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox={MAP_SANDBOX}
        className="h-full w-full border-0"
      />
    </div>
  );
}
