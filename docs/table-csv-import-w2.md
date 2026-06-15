# Table v2 — CSV Import — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-12
**Status:** **Table CSV import complete.** Other Table v2 parts (public sort/search via `runtime/table.js`, responsive modes, raised caps) and the rest of W2 (Charts, Carousel, Countdown/Alert/Pricing) remain.

W2 is a multi-widget phase. This pass ships **CSV import** for the existing Table widget —
an in-house RFC 4180-subset parser (no package) + an inspector import control.

## Shipped

- **Pure parser (`csv-utils.ts`)** — `parseCsv(text): string[][]`, a dependency-free RFC 4180
  subset: comma delimiters; CRLF / LF / lone-CR records; double-quote quoting; escaped quotes
  (`""`); quoted fields containing commas and newlines (embedded CRLF normalised to LF);
  preserved spaces; no phantom trailing row from a final newline. Plus
  `csvToTableProps(text)` → `{ headers, rows }`: first record → headers, rest → body, columns
  clamped to `MAX_TABLE_COLUMNS` (6) and body to `MAX_TABLE_ROWS` (20), each body row
  padded/truncated to the header width, ids generated via the existing `genTable*Id` helpers.
  Returns `null` when there is nothing usable.
- **Inspector (`TableContentEditor`)** — an "Import from CSV" panel: a monospace textarea +
  an "Import & replace" button (+ empty-input error). On import the table **data** is replaced
  while **formatting** (caption/style/density/align) is preserved. Strings in `he.ts`.
- **No schema change, no new widget, no package** — it populates the existing
  `TableWidgetProps.headers/rows`.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `csv-utils` 21: every RFC 4180 case — quoting,
escaped quotes, embedded commas/newlines, CRLF/CR, trailing newline, blank lines, plus the
table-mapper clamping/padding/truncation), Hebrew/RGL/package/migration scans clean.

**Browser QA:** the parser — the bug-prone core — is exhaustively asserted (21 cases); the
import control is a controlled textarea → `csvToTableProps` → `onChange`, build-verified. The
live paste→populate flow was not re-driven (the accessible scratch page has no Table widget and
the automation tab lost admin auth); it is straightforward to confirm by pasting CSV into any
Table widget's Content tab.

## Remaining Table v2 / W2 (separate passes)
Responsive modes (stack/scroll/priority columns), on-canvas cell editing; **Carousel**
(ContainerSlot + `runtime/carousel.js`), Alert/Pricing presets.

## Public sort/search (2026-06-13) — ✅ complete

Progressive enhancement, **no new widget** — two additive opt-in flags on the existing table.

- **Schema** — `TableWidgetProps.sortable?` / `searchable?` (normalized to booleans; default false).
  `setTableOptions` and `NormalizedTableProps` carry them; `sectionsNeedTableRuntime()` is a pure
  deep scan (incl. nested panels/cards) used to gate the runtime.
- **Markup (`TableWidget`)** — only when enabled: a `data-table` container; `data-table-sortable`
  on the `<table>` with `data-sort-index` + `aria-sort="none"` on each header; a search `<input
  data-table-search>` inside a **`hidden`** `[data-table-search-wrap]` (so JS-off shows a clean
  static table with no inert control) and a `hidden` `[data-table-empty]` note. The static table is
  byte-identical to before when both flags are off.
- **Runtime (`public/runtime/table.js`, ~2KB dep-free IIFE)** — reveals the search box; wires
  numeric-aware column sort (asc ⇄ desc, `aria-sort` + ▲/▼ caret, click + Enter/Space, focusable
  headers) by reordering `tbody` rows; case-insensitive substring row filter that toggles
  `display:none` per row and shows the "no results" note when nothing matches. Sorting reads
  `row.children[index].textContent`, so it works whether the first cell is a `<th>` (row header) or
  `<td>`.
- **Conditional load** — `GridPageRenderer` injects the script only when `sectionsNeedTableRuntime()`
  is true (reuses the B2b/B3b runtime-loading pattern). Plain tables ship zero public JS.
- **Validation** — table-badge assertions +~16 (defaults false / non-boolean coercion, opt-in
  attribute markup, static-table emits none of the enhancement attrs, deep-scan gate incl. nested,
  runtime is import/RGL-free). tsc/build/full sweep/Hebrew/RGL scans green. No migration, no package.

## Next
Remaining W2: **Carousel** (new container widget + `runtime/carousel.js`), then Alert/Pricing presets.
