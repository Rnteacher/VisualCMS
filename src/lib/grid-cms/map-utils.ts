/**
 * map-utils.ts — pure helpers for the `map` leaf widget (X7O-D).
 *
 * A Map widget embeds a single provider map via an <iframe>. The iframe `src` is
 * accepted ONLY through a STRICT host/path allowlist (`sanitizeMapEmbedUrl`),
 * which fails closed: anything that is not an https URL to an approved map embed
 * host+path returns null (→ the renderer shows a safe placeholder, never an
 * iframe). Raw <iframe> markup and dangerous schemes (javascript:/data:/…) can
 * never pass because the value is parsed as a URL and matched against the
 * allowlist. NOT a Design Unit / Container Widget; no scripts, no SDK.
 */

import type {
  MapAspectRatio,
  MapProvider,
  MapWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const MAP_PROVIDERS = ["googleMaps", "openStreetMap"] as const;
export const MAP_ASPECT_RATIOS = ["16:9", "4:3", "1:1"] as const;

const MAX_TITLE_LENGTH = 160;
const MAX_URL_LENGTH = 2000;

const DEFAULT_PROVIDER: MapProvider = "googleMaps";
const DEFAULT_ASPECT: MapAspectRatio = "16:9";

/**
 * Strict allowlist: normalized host (lowercased, leading `www.` stripped) → the
 * pathname prefixes permitted for that host. https-only is enforced separately.
 */
const ALLOWED_MAP_HOSTS: Record<string, string[]> = {
  "google.com": ["/maps/embed"],
  "maps.google.com": ["/maps"],
  "openstreetmap.org": ["/export/embed.html"],
};

export type NormalizedMapProps = {
  provider: MapProvider;
  embedUrl: string;
  title: string;
  aspectRatio: MapAspectRatio;
};

// ---------------------------------------------------------------------------
// Coercion / sanitisation
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value.trim();
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * Returns a safe map embed URL string, or null when it is not an approved
 * provider embed URL. Fail-closed: parse errors, non-https, unknown hosts,
 * non-allowlisted paths, and any non-string input all return null. Raw <iframe>
 * input never parses as a URL → null.
 */
export function sanitizeMapEmbedUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  // https only — rejects http/javascript/data/vbscript/file/blob and the like.
  if (parsed.protocol !== "https:") return null;

  const host = normalizeHost(parsed.hostname);
  const allowedPaths = ALLOWED_MAP_HOSTS[host];
  if (!allowedPaths) return null;

  const path = parsed.pathname;
  const pathOk = allowedPaths.some(
    (prefix) => path === prefix || path.startsWith(prefix),
  );
  if (!pathOk) return null;

  return parsed.toString();
}

/** Best-effort provider inferred from a sanitized URL (for UI display only). */
export function mapProviderFromUrl(url: string): MapProvider | null {
  const safe = sanitizeMapEmbedUrl(url);
  if (!safe) return null;
  try {
    const host = normalizeHost(new URL(safe).hostname);
    return host === "openstreetmap.org" ? "openStreetMap" : "googleMaps";
  } catch {
    return null;
  }
}

function normalizeProvider(value: unknown): MapProvider {
  return MAP_PROVIDERS.includes(value as MapProvider)
    ? (value as MapProvider)
    : DEFAULT_PROVIDER;
}

function normalizeAspectRatio(value: unknown): MapAspectRatio {
  return MAP_ASPECT_RATIOS.includes(value as MapAspectRatio)
    ? (value as MapAspectRatio)
    : DEFAULT_ASPECT;
}

export function normalizeMapProps(props: unknown): NormalizedMapProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<MapWidgetProps>)
      : {};

  return {
    provider: normalizeProvider(raw.provider),
    // Keep the raw author-entered URL for editing; the renderer sanitizes again
    // before constructing the iframe `src`.
    embedUrl: coerceString(raw.embedUrl, MAX_URL_LENGTH),
    title: coerceString(raw.title, MAX_TITLE_LENGTH),
    aspectRatio: normalizeAspectRatio(raw.aspectRatio),
  };
}

// ---------------------------------------------------------------------------
// Mutation helper (pure; never mutate input)
// ---------------------------------------------------------------------------

export function setMapField(
  props: MapWidgetProps,
  patch: Partial<Pick<MapWidgetProps, "provider" | "embedUrl" | "title" | "aspectRatio">>,
): MapWidgetProps {
  const normalized = normalizeMapProps(props);
  return {
    ...normalized,
    ...(patch.provider !== undefined ? { provider: normalizeProvider(patch.provider) } : {}),
    ...(patch.embedUrl !== undefined ? { embedUrl: coerceString(patch.embedUrl, MAX_URL_LENGTH) } : {}),
    ...(patch.title !== undefined ? { title: coerceString(patch.title, MAX_TITLE_LENGTH) } : {}),
    ...(patch.aspectRatio !== undefined ? { aspectRatio: normalizeAspectRatio(patch.aspectRatio) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget)
// ---------------------------------------------------------------------------

export function createDefaultMapProps(): MapWidgetProps {
  return {
    provider: DEFAULT_PROVIDER,
    embedUrl: "",
    title: "",
    aspectRatio: DEFAULT_ASPECT,
  };
}

// ---------------------------------------------------------------------------
// Allowlisted aspect-ratio class helper (static literals only).
// ---------------------------------------------------------------------------

export function getMapAspectClass(aspectRatio: MapAspectRatio): string {
  switch (aspectRatio) {
    case "4:3":
      return "aspect-[4/3]";
    case "1:1":
      return "aspect-square";
    case "16:9":
    default:
      return "aspect-video";
  }
}
