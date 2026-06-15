/**
 * table-utils.ts - pure helpers for the `table` leaf widget (X7O-E).
 *
 * A Table is a simple semantic text table for static structured information.
 * It is NOT a Design Unit and NOT a Container Widget: no nested layouts, no raw
 * RGL, no HTML/markdown/rich text, no sorting/filtering/searching, no formulas.
 *
 * Rules:
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Max 6 columns and 20 rows.
 *   - Every header, row, and cell gets a stable unique id; duplicates repair.
 *   - Every row has exactly the same number of cells as the headers.
 *   - Strings are coerced and capped. Display options fall back safely.
 */

import type {
  TableAlign,
  TableCell,
  TableDensity,
  TableRow,
  TableStyle,
  TableWidgetProps,
} from "./schema";

export const TABLE_STYLES = ["plain", "striped", "bordered"] as const;
export const TABLE_DENSITIES = ["compact", "normal", "spacious"] as const;
export const TABLE_ALIGNS = ["start", "center", "end"] as const;

export const MAX_TABLE_COLUMNS = 6;
export const MAX_TABLE_ROWS = 20;

const MAX_CAPTION_LENGTH = 240;
const MAX_CELL_TEXT_LENGTH = 500;
const DEFAULT_STYLE: TableStyle = "plain";
const DEFAULT_DENSITY: TableDensity = "normal";
const DEFAULT_ALIGN: TableAlign = "start";
const DEFAULT_COLUMNS = 3;
const DEFAULT_ROWS = 3;

export type NormalizedTableProps = {
  caption?: string;
  headers: TableCell[];
  rows: TableRow[];
  style: TableStyle;
  density: TableDensity;
  align: TableAlign;
  firstColumnHeader: boolean;
  sortable: boolean;
  searchable: boolean;
};

let idCounter = 0;
function genId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

export function genTableHeaderId(): string {
  return genId("th");
}

export function genTableRowId(): string {
  return genId("tr");
}

export function genTableCellId(): string {
  return genId("td");
}

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeStyle(value: unknown): TableStyle {
  return TABLE_STYLES.includes(value as TableStyle)
    ? (value as TableStyle)
    : DEFAULT_STYLE;
}

function normalizeDensity(value: unknown): TableDensity {
  return TABLE_DENSITIES.includes(value as TableDensity)
    ? (value as TableDensity)
    : DEFAULT_DENSITY;
}

function normalizeAlign(value: unknown): TableAlign {
  return TABLE_ALIGNS.includes(value as TableAlign)
    ? (value as TableAlign)
    : DEFAULT_ALIGN;
}

function normalizeCell(value: unknown, seenIds: Set<string>, fallbackPrefix: string): TableCell {
  const raw =
    typeof value === "object" && value !== null
      ? (value as Partial<TableCell>)
      : {};
  const rawId = typeof raw.id === "string" ? raw.id : "";
  const id = rawId && !seenIds.has(rawId) ? rawId : genId(fallbackPrefix);
  seenIds.add(id);
  return { id, text: coerceString(raw.text, MAX_CELL_TEXT_LENGTH) };
}

function inferColumnCount(raw: Partial<TableWidgetProps>): number {
  const headerCount = Array.isArray(raw.headers) ? raw.headers.length : 0;
  if (headerCount > 0) return Math.min(headerCount, MAX_TABLE_COLUMNS);
  const rows = Array.isArray(raw.rows) ? raw.rows : [];
  let max = 0;
  for (const row of rows) {
    const cells =
      typeof row === "object" && row !== null && Array.isArray((row as Partial<TableRow>).cells)
        ? (row as Partial<TableRow>).cells?.length ?? 0
        : 0;
    max = Math.max(max, cells);
  }
  return Math.min(max, MAX_TABLE_COLUMNS);
}

export function normalizeTableProps(props: unknown): NormalizedTableProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<TableWidgetProps>)
      : {};

  const seenIds = new Set<string>();
  const columnCount = inferColumnCount(raw);
  const rawHeaders = Array.isArray(raw.headers) ? raw.headers : [];
  const headers: TableCell[] = [];

  for (let i = 0; i < columnCount; i++) {
    headers.push(normalizeCell(rawHeaders[i], seenIds, "th"));
  }

  const rows: TableRow[] = [];
  if (columnCount > 0) {
    const rawRows = Array.isArray(raw.rows) ? raw.rows.slice(0, MAX_TABLE_ROWS) : [];
    for (const entry of rawRows) {
      const rawRow =
        typeof entry === "object" && entry !== null ? (entry as Partial<TableRow>) : {};
      const rawId = typeof rawRow.id === "string" ? rawRow.id : "";
      const id = rawId && !seenIds.has(rawId) ? rawId : genTableRowId();
      seenIds.add(id);
      const rawCells = Array.isArray(rawRow.cells) ? rawRow.cells : [];
      const cells: TableCell[] = [];
      for (let i = 0; i < columnCount; i++) {
        cells.push(normalizeCell(rawCells[i], seenIds, "td"));
      }
      rows.push({ id, cells });
    }
  }

  const caption = coerceString(raw.caption, MAX_CAPTION_LENGTH);
  return {
    ...(caption ? { caption } : {}),
    headers,
    rows,
    style: normalizeStyle(raw.style),
    density: normalizeDensity(raw.density),
    align: normalizeAlign(raw.align),
    firstColumnHeader: raw.firstColumnHeader === true,
    sortable: raw.sortable === true,
    searchable: raw.searchable === true,
  };
}

/**
 * Deep scan (incl. nested container panels / cardsGrid cards): does any table
 * widget enable sorting or search? The page renderer loads `runtime/table.js`
 * ONLY when this is true. Pure; never throws.
 */
export function sectionsNeedTableRuntime(
  sections: readonly { widgets?: unknown }[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    const widgets = (section as { widgets?: unknown })?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      const w = widget as { type?: string; props?: Record<string, unknown> };
      if (w?.type === "table" && (w.props?.sortable === true || w.props?.searchable === true)) {
        return true;
      }
      const props = w?.props as { panels?: unknown; cards?: unknown } | undefined;
      const panels = props?.panels;
      if (Array.isArray(panels)) {
        for (const panel of panels) {
          const ps = (panel as { sections?: unknown })?.sections;
          if (Array.isArray(ps) && sectionsNeedTableRuntime(ps as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
      const cards = props?.cards;
      if (Array.isArray(cards)) {
        for (const card of cards) {
          const cs = (card as { sections?: unknown })?.sections;
          if (Array.isArray(cs) && sectionsNeedTableRuntime(cs as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

export function addTableColumn(props: TableWidgetProps): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  if (normalized.headers.length >= MAX_TABLE_COLUMNS) return normalized;
  return {
    ...normalized,
    headers: [...normalized.headers, { id: genTableHeaderId(), text: "" }],
    rows: normalized.rows.map((row) => ({
      ...row,
      cells: [...row.cells, { id: genTableCellId(), text: "" }],
    })),
  };
}

export function removeTableColumn(props: TableWidgetProps, columnIndex: number): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  if (columnIndex < 0 || columnIndex >= normalized.headers.length) return normalized;
  if (normalized.headers.length <= 1) {
    return { ...normalized, headers: [], rows: [] };
  }
  return {
    ...normalized,
    headers: normalized.headers.filter((_, index) => index !== columnIndex),
    rows: normalized.rows.map((row) => ({
      ...row,
      cells: row.cells.filter((_, index) => index !== columnIndex),
    })),
  };
}

export function addTableRow(props: TableWidgetProps): TableWidgetProps {
  let normalized = normalizeTableProps(props);
  if (normalized.rows.length >= MAX_TABLE_ROWS) return normalized;
  if (normalized.headers.length === 0) {
    normalized = {
      ...normalized,
      headers: [{ id: genTableHeaderId(), text: "" }],
    };
  }
  return {
    ...normalized,
    rows: [
      ...normalized.rows,
      {
        id: genTableRowId(),
        cells: normalized.headers.map(() => ({ id: genTableCellId(), text: "" })),
      },
    ],
  };
}

export function removeTableRow(props: TableWidgetProps, rowId: string): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  return { ...normalized, rows: normalized.rows.filter((row) => row.id !== rowId) };
}

export function moveTableRow(
  props: TableWidgetProps,
  index: number,
  delta: number,
): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  const rows = [...normalized.rows];
  const target = index + delta;
  if (index < 0 || index >= rows.length || target < 0 || target >= rows.length) {
    return normalized;
  }
  const [moved] = rows.splice(index, 1);
  rows.splice(target, 0, moved);
  return { ...normalized, rows };
}

export function updateTableHeaderCell(
  props: TableWidgetProps,
  columnIndex: number,
  text: string,
): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  return {
    ...normalized,
    headers: normalized.headers.map((cell, index) =>
      index === columnIndex
        ? { ...cell, text: coerceString(text, MAX_CELL_TEXT_LENGTH) }
        : cell,
    ),
  };
}

export function updateTableBodyCell(
  props: TableWidgetProps,
  rowId: string,
  columnIndex: number,
  text: string,
): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  return {
    ...normalized,
    rows: normalized.rows.map((row) =>
      row.id === rowId
        ? {
            ...row,
            cells: row.cells.map((cell, index) =>
              index === columnIndex
                ? { ...cell, text: coerceString(text, MAX_CELL_TEXT_LENGTH) }
                : cell,
            ),
          }
        : row,
    ),
  };
}

export function setTableOptions(
  props: TableWidgetProps,
  patch: Partial<
    Pick<
      TableWidgetProps,
      "caption" | "style" | "density" | "align" | "firstColumnHeader" | "sortable" | "searchable"
    >
  >,
): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  const caption =
    patch.caption !== undefined
      ? coerceString(patch.caption, MAX_CAPTION_LENGTH)
      : normalized.caption ?? "";
  return {
    ...normalized,
    ...(caption ? { caption } : { caption: undefined }),
    ...(patch.style !== undefined ? { style: normalizeStyle(patch.style) } : {}),
    ...(patch.density !== undefined ? { density: normalizeDensity(patch.density) } : {}),
    ...(patch.align !== undefined ? { align: normalizeAlign(patch.align) } : {}),
    ...(patch.firstColumnHeader !== undefined
      ? { firstColumnHeader: patch.firstColumnHeader === true }
      : {}),
    ...(patch.sortable !== undefined ? { sortable: patch.sortable === true } : {}),
    ...(patch.searchable !== undefined ? { searchable: patch.searchable === true } : {}),
  };
}

export function deepCloneTableProps(props: unknown): TableWidgetProps {
  const normalized = normalizeTableProps(props);
  return {
    ...normalized,
    headers: normalized.headers.map((cell) => ({
      ...cell,
      id: genTableHeaderId(),
    })),
    rows: normalized.rows.map((row) => ({
      ...row,
      id: genTableRowId(),
      cells: row.cells.map((cell) => ({
        ...cell,
        id: genTableCellId(),
      })),
    })),
  };
}

export function createDefaultTableProps(): TableWidgetProps {
  const headers = Array.from({ length: DEFAULT_COLUMNS }, () => ({
    id: genTableHeaderId(),
    text: "",
  }));
  return {
    caption: "",
    headers,
    rows: Array.from({ length: DEFAULT_ROWS }, () => ({
      id: genTableRowId(),
      cells: headers.map(() => ({ id: genTableCellId(), text: "" })),
    })),
    style: DEFAULT_STYLE,
    density: DEFAULT_DENSITY,
    align: DEFAULT_ALIGN,
    firstColumnHeader: false,
  };
}
