/**
 * csv-utils.ts — pure RFC 4180-subset CSV parser + table mapper (W2, Table v2).
 *
 * In-house parser, NO dependency. Handles the RFC 4180 essentials: comma
 * delimiters, CRLF/LF/CR records, double-quote quoting, escaped quotes (`""`),
 * and quoted fields containing commas / newlines. Pure + fully assertable.
 */

import type { TableCell, TableRow, TableWidgetProps } from "./schema";
import {
  genTableCellId,
  genTableHeaderId,
  genTableRowId,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
} from "./table-utils";

/**
 * Escapes one CSV field (RFC 4180): wraps in quotes (doubling inner quotes) when
 * it contains a comma, quote, or newline. **CSV-injection-safe:** a value whose
 * first character could be read as a spreadsheet formula (`= + - @`, tab, CR) is
 * prefixed with `'` so Excel/Sheets treat it as text. Pure.
 */
export function escapeCsvField(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/** Serializes a matrix to a CSV string (CRLF record separators). Pure. */
export function serializeCsv(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  return rows.map((row) => row.map(escapeCsvField).join(",")).join("\r\n");
}

/**
 * Parses CSV text into a matrix of string cells. Returns `[]` for empty input.
 * A trailing record separator does not produce a trailing empty row.
 */
export function parseCsv(text: string): string[][] {
  if (typeof text !== "string" || text === "") return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  while (i < n) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      // Normalize CRLF → LF inside a quoted field.
      if (c === "\r" && text[i + 1] === "\n") {
        field += "\n";
        i += 2;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }

    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ",") {
      endField();
      i += 1;
      continue;
    }
    if (c === "\r") {
      endRow();
      if (text[i + 1] === "\n") i += 1;
      i += 1;
      continue;
    }
    if (c === "\n") {
      endRow();
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }

  // Flush the final field/row, but drop a phantom trailing empty record left by a
  // final newline.
  endField();
  const isTrailingEmpty = row.length === 1 && row[0] === "" && rows.length > 0;
  if (!isTrailingEmpty) rows.push(row);

  return rows;
}

/**
 * Builds Table widget `headers` + `rows` from CSV text. The first record is the
 * header row; the rest are body rows. Columns are clamped to `MAX_TABLE_COLUMNS`
 * and body rows to `MAX_TABLE_ROWS`; each body row is padded/truncated to the
 * header width. Returns `null` when there is nothing usable to import.
 */
export function csvToTableProps(
  text: string,
): Pick<TableWidgetProps, "headers" | "rows"> | null {
  const matrix = parseCsv(text);
  if (matrix.length === 0) return null;

  const headerCells = matrix[0]!.slice(0, MAX_TABLE_COLUMNS);
  const columnCount = headerCells.length;
  if (columnCount === 0) return null;

  const headers: TableCell[] = headerCells.map((textValue) => ({
    id: genTableHeaderId(),
    text: textValue,
  }));

  const rows: TableRow[] = matrix
    .slice(1, 1 + MAX_TABLE_ROWS)
    .map((record) => {
      const cells: TableCell[] = [];
      for (let c = 0; c < columnCount; c += 1) {
        cells.push({ id: genTableCellId(), text: record[c] ?? "" });
      }
      return { id: genTableRowId(), cells };
    });

  return { headers, rows };
}
