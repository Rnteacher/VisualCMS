/**
 * ListingWidget — public renderer for the `listing` leaf widget (H3).
 *
 * Renders a responsive grid of cards from the SERVER-INJECTED `props.entries`
 * (resolved by `listing-data-resolver.ts` from published content entries). The
 * renderer is pure + SSR — **zero client JS**, so page 1 works JS-off. When no
 * entries are injected (e.g. in the editor canvas, or an unconfigured/empty
 * type) it shows a neutral placeholder. RGL-free, no external scripts.
 */

import { he } from "@/lib/i18n/he";
import type { ListingWidgetProps } from "@/lib/grid-cms/schema";
import {
  getListingColumnsClass,
  normalizeListingEntries,
  normalizeListingProps,
} from "@/lib/grid-cms/listing-utils";
import { sanitizeHref } from "@/lib/grid-cms/wrapper-link";

const titleStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const descStyle = { color: "var(--cms-color-muted-text, #64748b)" };
const cardClass =
  "flex flex-col overflow-hidden rounded-xl border " +
  "border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)]";

export function ListingWidget({ props }: { props: ListingWidgetProps }) {
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.listing;
  const { columns, searchable, pageSize, serverPaginated } = normalizeListingProps(props);
  const entries = normalizeListingEntries(props.entries);

  if (entries.length === 0) {
    return (
      <div
        dir="rtl"
        data-widget="listing"
        data-widget-type="listing"
        className="rounded-xl border border-dashed border-[var(--cms-color-border,#e5e7eb)] p-8 text-center text-sm"
        style={descStyle}
      >
        {t.emptyState}
      </div>
    );
  }

  const grid = (
    <div
      dir="rtl"
      data-widget="listing"
      data-widget-type="listing"
      data-listing-grid
      className={`grid items-stretch gap-5 ${getListingColumnsClass(columns)}`}
    >
      {entries.map((entry) => {
        const href = sanitizeHref(entry.href);
        const titleAttr = entry.title.toLowerCase();
        const inner = (
          <>
            {entry.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={entry.imageUrl} alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" />
            ) : null}
            <div className="flex flex-col gap-2 p-4">
              <h3 className="text-base font-bold leading-snug" style={titleStyle}>
                {entry.title}
              </h3>
              {entry.description ? (
                <p className="text-sm leading-5" style={descStyle}>
                  {entry.description}
                </p>
              ) : null}
            </div>
          </>
        );

        return href ? (
          <a key={entry.id} href={href} data-listing-card data-listing-title={titleAttr} className={`${cardClass} transition-shadow hover:shadow-md`}>
            {inner}
          </a>
        ) : (
          <div key={entry.id} data-listing-card data-listing-title={titleAttr} className={cardClass}>
            {inner}
          </div>
        );
      })}
    </div>
  );

  // H3 — server pagination: a zero-JS anchor pager (crawlable, no runtime). The
  // resolver injects `pagination`; prev/next are plain links (absent at the
  // first/last page → a disabled-looking span). Takes precedence over the client
  // search/pager path.
  if (serverPaginated) {
    const pg = props.pagination;
    if (!pg || pg.totalPages <= 1) return grid;
    const linkClass = "rounded-md border px-3 py-1.5 text-sm";
    const disabledClass = "rounded-md border px-3 py-1.5 text-sm opacity-40";
    return (
      <div dir="rtl" className="flex flex-col gap-4">
        {grid}
        <nav className="flex items-center justify-center gap-3" aria-label={t.pagerLabel}>
          {pg.prevHref ? (
            <a href={pg.prevHref} rel="prev" className={linkClass}>
              {t.prevPage}
            </a>
          ) : (
            <span className={disabledClass} aria-disabled="true">
              {t.prevPage}
            </span>
          )}
          <span style={descStyle}>{`${pg.page} / ${pg.totalPages}`}</span>
          {pg.nextHref ? (
            <a href={pg.nextHref} rel="next" className={linkClass}>
              {t.nextPage}
            </a>
          ) : (
            <span className={disabledClass} aria-disabled="true">
              {t.nextPage}
            </span>
          )}
        </nav>
      </div>
    );
  }

  // No client features → render the bare grid (zero JS, no runtime gate).
  if (!searchable && pageSize <= 0) return grid;

  // Search box + pager are hidden at SSR; runtime/listing.js reveals + wires them
  // (gated injection). JS-off ⇒ all SSR'd cards remain visible.
  return (
    <div
      dir="rtl"
      data-listing
      {...(pageSize > 0 ? { "data-listing-page-size": String(pageSize) } : {})}
      className="flex flex-col gap-4"
    >
      {searchable ? (
        <input
          type="search"
          data-listing-search
          placeholder={t.searchPlaceholder}
          className="hidden w-full max-w-xs rounded-md border border-[var(--cms-color-border,#d1d5db)] px-3 py-2 text-sm"
        />
      ) : null}
      {grid}
      {pageSize > 0 ? (
        <div data-listing-pager className="hidden items-center justify-center gap-3 text-sm">
          <button type="button" data-listing-prev className="rounded-md border px-3 py-1.5 disabled:opacity-40">
            {t.prevPage}
          </button>
          <span data-listing-pageinfo style={descStyle} />
          <button type="button" data-listing-next className="rounded-md border px-3 py-1.5 disabled:opacity-40">
            {t.nextPage}
          </button>
        </div>
      ) : null}
    </div>
  );
}
