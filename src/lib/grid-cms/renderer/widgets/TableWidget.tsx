/**
 * TableWidget - public renderer for the `table` leaf widget (X7O-E).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a semantic <table> with optional
 * <caption>, <thead>, and row-header <th scope="row"> when requested. Text is
 * plain React text, so raw HTML/markdown/scripts are never interpreted.
 */

import type { TableWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeTableProps } from "@/lib/grid-cms/table-utils";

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

  return (
    <div
      data-widget="table"
      data-widget-type="table"
      className="w-full overflow-x-auto"
    >
      <table className="min-w-full border-collapse text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]">
        {normalized.caption ? (
          <caption className="caption-top pb-2 text-start text-sm font-medium text-[var(--cms-widget-text-color,var(--cms-color-muted-text,#475569))]">
            {normalized.caption}
          </caption>
        ) : null}
        {hasHeaders ? (
          <thead>
            <tr className="bg-[var(--cms-color-surface,#ffffff)]">
              {normalized.headers.map((cell) => (
                <th
                  key={cell.id}
                  scope="col"
                  className={`${cellClass} ${borderClass} font-semibold`}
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
  );
}
