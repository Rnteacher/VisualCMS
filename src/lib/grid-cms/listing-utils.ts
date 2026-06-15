/**
 * listing-utils.ts — pure helpers for the `listing` leaf widget (H3).
 *
 * A Listing widget renders a responsive grid of CARDS, one per published content
 * entry of a chosen content type. The entry data is **injected by a server-side
 * resolver** (`listing-data-resolver.ts`) into `props.entries` before render —
 * exactly like `dynamicField.value` is injected. The renderer itself stays pure
 * (RGL-free, no DB): it renders whatever entries were injected, so page 1 is SSR
 * and works with **zero client JS**.
 *
 * This module is pure: config normalization, injected-entry normalization, a
 * Tailwind columns helper, and a pure layout-patcher used by the resolver +
 * assertions. No React, no DB, no I/O. Never mutates inputs.
 */

import type { GridPageLayout, GridSection, ListingWidgetProps as ListingProps } from "./schema";

// ---------------------------------------------------------------------------
// Types (re-exported from schema)
// ---------------------------------------------------------------------------

import type {
  ListingColumns,
  ListingEntry,
  ListingPagination,
  ListingSort,
  ListingWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const LISTING_SORTS = ["newest", "oldest", "title"] as const;
export const LISTING_COLUMNS = [2, 3, 4] as const;

export const MAX_LISTING_LIMIT = 24;
export const DEFAULT_LISTING_LIMIT = 6;

/**
 * Safety cap on the TOTAL published entries a server-paginated listing will scan
 * (bounds memory / DB work). Server pagination is not bound by `limit` (whose
 * purpose is the embedded-set size for the non-paginated / client modes).
 */
export const MAX_LISTING_TOTAL = 500;

const DEFAULT_SORT: ListingSort = "newest";
const DEFAULT_COLUMNS: ListingColumns = 3;

const MAX_KEY_LENGTH = 60;
const MAX_LINK_BASE_LENGTH = 200;

/** The normalised author config — never includes the injected `entries`. */
export type NormalizedListingConfig = {
  contentTypeKey: string;
  limit: number;
  sort: ListingSort;
  columns: ListingColumns;
  descriptionField: string;
  imageField: string;
  linkBase: string;
  /** Show a client-side search box (filters cards by title). */
  searchable: boolean;
  /** Cards per page for pagination; 0 = no pagination. */
  pageSize: number;
  /** H3 — paginate on the server via a URL query param (zero-JS, crawlable). */
  serverPaginated: boolean;
};

// ---------------------------------------------------------------------------
// Coercion
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

/** Field-key token: keep `[a-z0-9_-]` (lower), like a content field key. */
function coerceFieldKey(value: unknown): string {
  return coerceString(value, MAX_KEY_LENGTH)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, MAX_KEY_LENGTH);
}

function normalizeSort(value: unknown): ListingSort {
  return LISTING_SORTS.includes(value as ListingSort) ? (value as ListingSort) : DEFAULT_SORT;
}

function normalizeColumns(value: unknown): ListingColumns {
  return LISTING_COLUMNS.includes(value as ListingColumns)
    ? (value as ListingColumns)
    : DEFAULT_COLUMNS;
}

function normalizeLimit(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : DEFAULT_LISTING_LIMIT;
  if (n < 1) return 1;
  if (n > MAX_LISTING_LIMIT) return MAX_LISTING_LIMIT;
  return n;
}

/**
 * Sanitise an author `linkBase` (the card-link prefix, e.g. "/projects").
 * Only a relative path is allowed (must start with "/", no "//", no scheme, no
 * backslash/control bytes). Trailing slash trimmed. Unsafe/empty → "".
 */
export function sanitizeLinkBase(value: unknown): string {
  const raw = coerceString(value, MAX_LINK_BASE_LENGTH).trim();
  if (!raw) return "";
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(raw) || raw.includes("\\")) return "";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
  return raw.replace(/\/+$/, "");
}

// ---------------------------------------------------------------------------
// Config normalization (author-editable props; excludes injected entries)
// ---------------------------------------------------------------------------

export function normalizeListingProps(props: unknown): NormalizedListingConfig {
  const raw =
    typeof props === "object" && props !== null ? (props as Partial<ListingWidgetProps>) : {};
  return {
    contentTypeKey: coerceFieldKey(raw.contentTypeKey),
    limit: normalizeLimit(raw.limit),
    sort: normalizeSort(raw.sort),
    columns: normalizeColumns(raw.columns),
    descriptionField: coerceFieldKey(raw.descriptionField),
    imageField: coerceFieldKey(raw.imageField),
    linkBase: sanitizeLinkBase(raw.linkBase),
    searchable: raw.searchable === true,
    pageSize: clampPageSize(raw.pageSize),
    // Server pagination is only meaningful with a page size.
    serverPaginated: raw.serverPaginated === true && clampPageSize(raw.pageSize) > 0,
  };
}

// ---------------------------------------------------------------------------
// Server pagination (H3) — pure helpers (no DB, no React, no I/O)
// ---------------------------------------------------------------------------

/**
 * The query-param name carrying a server-paginated listing's current page. Keyed
 * by widget id so multiple listings on one page paginate independently. The id is
 * slugged to a safe token; falls back to a stable default.
 */
export function listingPageParamName(widgetId: string): string {
  const slug = coerceString(widgetId, 80).toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40);
  return `lp_${slug || "x"}`;
}

/** Parse a raw page query value → a 1-based page integer ≥ 1 (default 1). */
export function parseListingPage(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n =
    typeof raw === "string" ? Number.parseInt(raw, 10) : typeof raw === "number" ? Math.floor(raw) : NaN;
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export type ListingPageSlice<T> = {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
};

/**
 * Slice `entries` to `page` (1-based) of `pageSize`. Clamps `page` into
 * `[1, totalPages]`. `pageSize <= 0` ⇒ a single page with everything.
 */
export function paginateListingEntries<T>(
  entries: readonly T[],
  page: number,
  pageSize: number,
): ListingPageSlice<T> {
  const total = entries.length;
  if (pageSize <= 0) return { items: [...entries], page: 1, totalPages: 1, total };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const clamped = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (clamped - 1) * pageSize;
  return { items: entries.slice(start, start + pageSize), page: clamped, totalPages, total };
}

/**
 * Build a relative href for `targetPage` of a paginated listing, preserving every
 * OTHER query param from `currentParams`. Page 1 drops the param (clean canonical
 * URL). Returns a path+query string (e.g. "?lp_x=2" or "/" when empty). Pure.
 */
export function buildListingPageHref(
  currentParams: Record<string, string | string[] | undefined> | undefined,
  paramName: string,
  targetPage: number,
): string {
  const sp = new URLSearchParams();
  if (currentParams) {
    for (const [key, value] of Object.entries(currentParams)) {
      if (key === paramName || value === undefined) continue;
      if (Array.isArray(value)) {
        for (const v of value) sp.append(key, v);
      } else {
        sp.set(key, value);
      }
    }
  }
  if (targetPage > 1) sp.set(paramName, String(targetPage));
  const qs = sp.toString();
  return qs ? `?${qs}` : "?";
}

/** Cards-per-page: 0 (no pagination) or [1, MAX_LISTING_LIMIT]. */
export function clampPageSize(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : 0;
  if (n <= 0) return 0;
  if (n > MAX_LISTING_LIMIT) return MAX_LISTING_LIMIT;
  return n;
}

/**
 * True when a listing widget uses a CLIENT feature needing `runtime/listing.js`.
 * Server pagination is zero-JS (anchor links), so a purely server-paginated,
 * non-searchable listing needs no runtime.
 */
export function listingNeedsRuntime(props: ListingProps): boolean {
  const n = normalizeListingProps(props);
  return n.searchable || (n.pageSize > 0 && !n.serverPaginated);
}

/** True when the section tree has a listing widget needing `runtime/listing.js`. */
export function sectionsNeedListingRuntime(sections: GridSection[]): boolean {
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type === "listing" && listingNeedsRuntime(widget.props as ListingProps)) return true;
    }
  }
  return false;
}

/** Immutable setter used by the inspector. */
export function setListingOption(
  props: ListingWidgetProps,
  patch: Partial<Pick<
    ListingWidgetProps,
    "contentTypeKey" | "limit" | "sort" | "columns" | "descriptionField" | "imageField" | "linkBase" | "searchable" | "pageSize" | "serverPaginated"
  >>,
): ListingWidgetProps {
  const n = normalizeListingProps(props);
  const merged = {
    ...n,
    ...(patch.contentTypeKey !== undefined ? { contentTypeKey: coerceFieldKey(patch.contentTypeKey) } : {}),
    ...(patch.limit !== undefined ? { limit: normalizeLimit(patch.limit) } : {}),
    ...(patch.sort !== undefined ? { sort: normalizeSort(patch.sort) } : {}),
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
    ...(patch.descriptionField !== undefined ? { descriptionField: coerceFieldKey(patch.descriptionField) } : {}),
    ...(patch.imageField !== undefined ? { imageField: coerceFieldKey(patch.imageField) } : {}),
    ...(patch.linkBase !== undefined ? { linkBase: sanitizeLinkBase(patch.linkBase) } : {}),
    ...(patch.searchable !== undefined ? { searchable: patch.searchable === true } : {}),
    ...(patch.pageSize !== undefined ? { pageSize: clampPageSize(patch.pageSize) } : {}),
    ...(patch.serverPaginated !== undefined ? { serverPaginated: patch.serverPaginated === true } : {}),
  };
  // Re-normalise so serverPaginated can't survive without a page size.
  return { ...merged, serverPaginated: merged.serverPaginated === true && merged.pageSize > 0 };
}

// ---------------------------------------------------------------------------
// Injected-entry normalization (server-injected; defensive on render)
// ---------------------------------------------------------------------------

const MAX_ENTRY_TITLE = 200;
const MAX_ENTRY_DESC = 400;
const MAX_ENTRY_URL = 2048;

/** A relative or http(s) URL is renderable; anything else is dropped. */
function safeUrl(value: unknown): string | undefined {
  const s = coerceString(value, MAX_ENTRY_URL).trim();
  if (!s) return undefined;
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(s) || s.includes("\\") || s.startsWith("//")) return undefined;
  if (s.startsWith("/") || s.startsWith("https://") || s.startsWith("http://")) return s;
  return undefined;
}

export function normalizeListingEntries(value: unknown): ListingEntry[] {
  if (!Array.isArray(value)) return [];
  const out: ListingEntry[] = [];
  for (const raw of value) {
    const c = typeof raw === "object" && raw !== null ? (raw as Partial<ListingEntry>) : {};
    const id = coerceString(c.id, 80);
    const title = coerceString(c.title, MAX_ENTRY_TITLE);
    if (!id || !title.trim()) continue;
    const entry: ListingEntry = { id, title };
    const description = coerceString(c.description, MAX_ENTRY_DESC).trim();
    const imageUrl = safeUrl(c.imageUrl);
    const href = safeUrl(c.href);
    if (description) entry.description = description;
    if (imageUrl) entry.imageUrl = imageUrl;
    if (href) entry.href = href;
    out.push(entry);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tailwind columns helper (static literals only)
// ---------------------------------------------------------------------------

export function getListingColumnsClass(columns: ListingColumns): string {
  switch (columns) {
    case 2:
      return "grid-cols-1 sm:grid-cols-2";
    case 4:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
    case 3:
    default:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  }
}

// ---------------------------------------------------------------------------
// Pure layout patcher (used by the server resolver + assertions)
// ---------------------------------------------------------------------------

/**
 * Returns a NEW layout with `props.entries` injected onto every `listing` widget
 * whose id is present in `entriesByWidgetId`. Never mutates the input. Iterates
 * top-level section widgets (listings live at section level, like dynamicField).
 */
export function applyListingEntriesToLayout(
  layout: GridPageLayout,
  entriesByWidgetId: Record<string, ListingEntry[]>,
): GridPageLayout {
  const ids = Object.keys(entriesByWidgetId);
  if (ids.length === 0) return layout;

  const patchedSections = layout.sections.map((section) => {
    const patchedWidgets = section.widgets.map((widget) => {
      if (widget.type !== "listing") return widget;
      const entries = entriesByWidgetId[widget.id];
      if (!entries) return widget;
      return { ...widget, props: { ...widget.props, entries } };
    });
    return { ...section, widgets: patchedWidgets };
  });

  return { ...layout, sections: patchedSections };
}

/** Per-widget resolved data: the page's cards + optional server-pagination meta. */
export type ListingWidgetData = { entries: ListingEntry[]; pagination?: ListingPagination };

/**
 * Like `applyListingEntriesToLayout`, but also injects `props.pagination` (server
 * pagination meta, H3). Never mutates the input. Used by the server resolver.
 */
export function applyListingDataToLayout(
  layout: GridPageLayout,
  dataByWidgetId: Record<string, ListingWidgetData>,
): GridPageLayout {
  const ids = Object.keys(dataByWidgetId);
  if (ids.length === 0) return layout;

  const patchedSections = layout.sections.map((section) => {
    const patchedWidgets = section.widgets.map((widget) => {
      if (widget.type !== "listing") return widget;
      const data = dataByWidgetId[widget.id];
      if (!data) return widget;
      // The stored props never carry `entries`/`pagination` (resolver-injected),
      // so we just add them. No annotation → no union-narrowing friction.
      const nextProps = data.pagination
        ? { ...widget.props, entries: data.entries, pagination: data.pagination }
        : { ...widget.props, entries: data.entries };
      return { ...widget, props: nextProps };
    });
    return { ...section, widgets: patchedWidgets };
  });

  return { ...layout, sections: patchedSections };
}

/** Collect the ids of every `listing` widget in a layout (top-level widgets). */
export function collectListingWidgetIds(layout: GridPageLayout): string[] {
  const ids: string[] = [];
  // Tolerate a non-v1 value (e.g. a v2 document) defensively.
  if (!layout || !Array.isArray(layout.sections)) return ids;
  for (const section of layout.sections) {
    for (const widget of section.widgets) {
      if (widget.type === "listing") ids.push(widget.id);
    }
  }
  return ids;
}
