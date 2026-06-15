/**
 * TableWidget - public renderer for the `table` leaf widget (X7O-E + W2).
 *
 * RGL-free, SSR-safe. The static table renders with ZERO client JS. When the
 * `sortable`/`searchable` options are on (W2) the markup is progressively
 * enhanced by `public/runtime/table.js`: the search box is hidden until the
 * runtime reveals it, and sortable headers gain click/keyboard sorting. With JS
 * disabled the table is a plain, fully-readable static table.
 *
 * Text is plain React text, so raw HTML/markdown/scripts are never interpreted.
 */

import type { TableWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeTableProps } from "@/lib/grid-cms/table-utils";
import { he } from "@/lib/i18n/he";

const densityClasses = {
  compact: "px-2 py-1.5 text-xs",
  normal: "px-3 py-2 text-sm",
  spacious: "px-4 py-3 text-sm",
} as const;

const alignClasses = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
} as const;

const t = he.admin.pages.detail.structuredEditor.widgetDefaults;

export function TableWidget({ props }: { props: TableWidgetProps }) {
  const normalized = normalizeTableProps(props);
  const hasHeaders = normalized.headers.some((cell) => cell.text.trim());
  const hasBody = normalized.rows.some((row) =>
    row.cells.some((cell) => cell.text.trim()),
  );
  if (
    normalized.headers.length === 0 ||
    (!hasHeaders && !hasBody && !normalized.caption)
  ) {
    return null;
  }

  const cellClass = `${densityClasses[normalized.density]} border-[var(--cms-color-border,#e5e7eb)] align-top leading-6 ${alignClasses[normalized.align]}`;
  const borderClass = normalized.style === "bordered" ? "border" : "border-b";
  // W2: sorting needs body headers to label the columns; search needs body rows.
  const sortable = normalized.sortable && hasHeaders;
  const searchable = normalized.searchable && hasBody;
  const enhanced = sortable || searchable;

  return (
    <div
      data-widget="table"
      data-widget-type="table"
      {...(enhanced ? { "data-table": "" } : {})}
      className="w-full"
    >
      {searchable ? (
        // Hidden until runtime/table.js reveals it → no inert control with JS off.
        <div hidden data-table-search-wrap className="mb-2">
          <input
            type="search"
            data-table-search
            aria-label={t.tableSearchLabel}
            placeholder={t.tableSearchPlaceholder}
            dir="rtl"
            className="w-full max-w-xs rounded-md border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)] px-3 py-1.5 text-sm text-[var(--cms-color-text,#0f172a)] outline-none focus:border-[var(--cms-color-accent,#6366f1)]"
          />
        </div>
      ) : null}
      <div className="w-full overflow-x-auto">
        <table
          {...(sortable ? { "data-table-sortable": "" } : {})}
          className="min-w-full border-collapse text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]"
        >
          {normalized.caption ? (
            <caption className="caption-top pb-2 text-start text-sm font-medium text-[var(--cms-widget-text-color,var(--cms-color-muted-text,#475569))]">
              {normalized.caption}
            </caption>
          ) : null}
          {hasHeaders ? (
            <thead>
              <tr className="bg-[var(--cms-color-surface,#ffffff)]">
                {normalized.headers.map((cell, columnIndex) => (
                  <th
                    key={cell.id}
                    scope="col"
                    {...(sortable
                      ? { "data-sort-index": columnIndex, "aria-sort": "none" }
                      : {})}
                    className={`${cellClass} ${borderClass} font-semibold ${sortable ? "cursor-pointer select-none" : ""}`}
                  >
                    {cell.text}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          {hasBody ? (
            <tbody>
              {normalized.rows.map((row, rowIndex) => (
                <tr
                  key={row.id}
                  className={
                    normalized.style === "striped" && rowIndex % 2 === 1
                      ? "bg-[var(--cms-color-surface,#ffffff)]/60"
                      : undefined
                  }
                >
                  {row.cells.map((cell, columnIndex) => {
                    if (normalized.firstColumnHeader && columnIndex === 0) {
                      return (
                        <th
                          key={cell.id}
                          scope="row"
                          className={`${cellClass} ${borderClass} font-medium`}
                        >
                          {cell.text}
                        </th>
                      );
                    }
                    return (
                      <td key={cell.id} className={`${cellClass} ${borderClass}`}>
                        {cell.text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ) : null}
        </table>
      </div>
      {searchable ? (
        <p hidden data-table-empty className="mt-2 text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {t.tableNoResults}
        </p>
      ) : null}
    </div>
  );
}
