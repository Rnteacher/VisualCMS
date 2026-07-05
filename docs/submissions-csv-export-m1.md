# Milestone 1.4 — Form submissions CSV export

**Date:** 2026-06-15
**Status:** ✅ Shipped. Fourth item of the ratified execution order; closes the F4-deferred CSV export.
**No migration. No package.**

---

## What shipped

A **CSV export** of first-party form submissions, served from a protected admin route and surfaced as an
"ייצוא ל‑CSV" button on the submissions viewer (`/admin/forms/submissions`).

### Pure core (minimum, reusing the existing CSV module)

- `csv-utils.ts` gains the **serialize** side to complement its parser: `escapeCsvField` (RFC-4180 quoting +
  **CSV-injection guard** — a value starting with `= + - @ \t \r` is `'`-prefixed so Excel/Sheets treat it as
  text) and `serializeCsv(matrix)` (CRLF rows).
- New pure `form-submissions-csv.ts`: `collectSubmissionFieldKeys` (sorted union of every submission's data
  keys → stable columns even for jagged submissions) + `buildSubmissionsCsv` (fixed metadata columns
  `id,created_at,status,submitter_name,submitter_email,mapped_entry_id` + one column per data field). Takes a
  minimal structural row type so it stays pure (no server-only import); the route passes `FormSubmissionRow[]`.

### Route + UI

- `GET /admin/forms/submissions/export` — protected by the admin auth proxy (matcher `/admin/:path*`), reads via
  the service-role DAL (`listFormSubmissionsForSite`, cap 5000), returns `text/csv; charset=utf-8` with a
  **UTF-8 BOM** (so Excel renders Hebrew), `Content-Disposition: attachment`, `Cache-Control: no-store`.
- The viewer shows the export button only when there are submissions; `he.ts` `exportCsv`.

## Verification

- `csv-utils.assertions.ts` extended: `escapeCsvField` (plain / null / quote-comma-newline / injection prefix),
  `serializeCsv` (CRLF), and a **round-trip** through `parseCsv`.
- `form-submissions-csv.assertions.ts` (new): field-key union (sorted), header layout, fixed+data column
  mapping, jagged-row gaps, null→empty, empty→header-only, and injection neutralised through the builder.
- Full sweep (**116 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Notes

The export is **CSV-injection-safe by construction** (the formula-prefix guard runs on every field), which
matters because submission values are untrusted public input. The route is service-role + proxy-protected, like
the viewer it sits beside.
