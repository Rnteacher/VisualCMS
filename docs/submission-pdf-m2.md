# Milestone 2.1 — Submission PDF via pdfmake (F5 / D9)

**Date:** 2026-06-15
**Status:** ✅ Pipeline shipped. The **one approved new dependency** of the whole roadmap (`pdfmake`) is now in.
**Package: `pdfmake` + `@types/pdfmake` (server-side only).** No migration. **Hebrew glyphs need one
owner-supplied font file (see below).**

---

## What shipped

A per-submission **PDF download** from the submissions viewer: `GET /admin/forms/submissions/[id]/pdf` renders
the submission (title, submitter, date, a field/value table) to a PDF via pdfmake. RTL-first (right-aligned).

### `pdfmake` — scope & safety

- **Server-side only.** Imported by the route + the render helper; never in the public page bundle, so the
  **zero-dependency public-output guarantee is intact** (PDF is a server route, not page content).
- pdfmake 0.3.x singleton API: `setFonts(...)` + `createPdf(docDef).getBuffer()`.
- Hardened: `setLocalAccessPolicy` restricts file reads to `.ttf`; `setUrlAccessPolicy(() => false)` forbids any
  external fetch (the doc is built from trusted local content only).
- `npm audit`: the 2 pre-existing moderate advisories are in `next`'s transitive `postcss` — **pdfmake added
  no new advisories.** (Not auto-fixing; the "fix" downgrades Next.)

### Pieces (minimum, layered)

- **Pure builder** `submission-pdf.ts`: `buildSubmissionPdfDocDefinition(submission, { font, labels })` → a
  plain `TDocumentDefinitions` (RTL `defaultStyle`, title, submitter/date lines, a field/value table). Pure
  data — fully assertable. Hebrew labels are **passed in** (sourced from `he.ts` by the route), so the builder
  carries no inline Hebrew.
- **Render** `submission-pdf-render.ts` (Node, DB-independent → assertable): `renderSubmissionPdf` configures
  fonts once and returns PDF `Buffer`. `hasHebrewFont()` detects `assets/fonts/Hebrew.ttf`.
- **DAL** `getFormSubmissionById` (service-role, site-scoped).
- **Route** (`runtime = "nodejs"`, proxy-protected) → `application/pdf` attachment.
- **UI**: a per-row "PDF" link on the viewer; `he.ts` `formSubmissions.pdf.*` + `exportPdf`.

### The one owner input — the Hebrew font

pdfmake's bundled Roboto has no Hebrew glyphs. Drop an OFL Hebrew TTF at **`assets/fonts/Hebrew.ttf`** (e.g.
Noto Sans Hebrew) and the route auto-switches to it — **no code change**. Until then the pipeline still
produces a valid PDF (Latin/numbers correct; Hebrew = tofu). Full instructions: `assets/fonts/README.md`. This
is the only thing I cannot supply (font binaries carry their own license and can't be fetched here).

## Verification

- `submission-pdf.assertions.ts`: the pure builder (RTL/font, title, submitter+date lines, field/value table
  rows, anonymous fallback, empty-data → header-only) **and the real render** — `renderSubmissionPdf` returns a
  non-trivial `Buffer` whose header is `%PDF-` (pdfmake genuinely produces a valid PDF, proven in the sweep).
- Full sweep (**117 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ (route registered) ·
  Hebrew / RGL scans clean · no migration.

## Deferred (rest of Milestone 2)

- **F1 email notification** (provider env decision — no package), **F1 file→Drive upload field** + **F4 dynamic
  recipients** (storage/schema migration). A "PDF from a template unit" (richer doc) is a later refinement —
  this slice is the clean submission-PDF baseline that exercises the approved dependency.
