# Document Model v2 (multi-canvas) — Phase M1

**Phase:** M1 (Master Implementation Plan Track M / vision §6, §17, §2.3) · **Date:** 2026-06-13
**Status:** **Foundation complete** — the v1→v2 normalizer + canvas ops + assertions (the literal
first M1 deliverable). The pages-strip editor UI + multi-canvas public render + storage wiring are
**M1b** (deferred, pairs with M2), so the **live single-canvas UX is byte-for-byte unchanged**.

A **document** is now modelled as one or more ordered **canvases**; each canvas holds the existing
`GridSection[]` body plus optional per-canvas settings. Pages default to a **single** canvas
(identical to today); multi-canvas documents are the slide/snap-flow experience built out in M2.

## Design — additive, lossless, zero live risk

This phase ships a **pure** model module only. It does **not** change the stored jsonb format, the
live renderer, or the editor — so nothing about the current single-canvas behaviour can regress. It is
the foundation M1b/M2 consume.

- **Back-compat is the invariant.** `normalizeGridDocument(value)` accepts a v1
  `{ version: 1, sections }` (or a bare `{ sections }`, or a raw `GridSection[]`) and wraps it
  **losslessly** into a single canvas; `documentToSections(doc)` flattens back, so a v1 document
  round-trips to the same sections in the same order. Each canvas's sections are normalised through the
  **existing** `normalizeGridPageLayout`, so widget normalization stays consistent.
- **Idempotent + id-repaired.** Re-normalizing is stable; missing/duplicate canvas ids are repaired;
  the document always has ≥1 canvas; canvases are capped at `MAX_CANVASES` (24).
- **Per-canvas settings (additive).** `CanvasSettings { name?, heightMode: "auto"|"fixed", fixedPx? }`
  — `fixedPx` clamped [200, 8000] and only kept for `heightMode === "fixed"`. (`heightMode/fixedPx`
  is the same key E3's page-height drag will write.)
- **Duplicate is collision-safe.** `duplicateCanvas` deep-clones the source sections with **fresh
  top-level section + widget ids** (placements remapped) so a duplicated canvas shares no top-level id
  with its source. *(Nested container-panel id remap is deferred to the editor deep-clone in M1b.)*

## Shipped

- **Model (`src/lib/grid-cms/document-model.ts`, pure)** — types `CanvasHeightMode` / `CanvasSettings`
  / `GridCanvas` / `GridDocument` (`version: 2`); `MAX_CANVASES`; `genCanvasId`;
  `normalizeGridDocument` (v2 / v1 / bare / array / garbage → always ≥1 canvas, idempotent);
  `documentToSections`; `isMultiCanvas`; `createDefaultCanvas`; canvas ops `addCanvas` /
  `duplicateCanvas` / `removeCanvas` (never < 1) / `moveCanvas` / `updateCanvasSettings`;
  `resolveCanvasSegmentStyle` (auto → `100vh`, fixed → `<px>px`, for the M1b/M2 renderer).

### Validation
`document-model.assertions.ts` (32): v1→v2 lossless wrap (sections/ids/order preserved, flatten
round-trip), bare/array/garbage inputs, **idempotence**, v2 duplicate-id repair + order preservation,
settings normalization (trim/clamp/auto-drops-fixedPx/empty→undefined), ops (add+cap, move, remove
never-below-1, **duplicate regenerates section+widget ids and remaps placements**), settings set/clear,
segment style. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No migration, no package, no
new widget, no change to existing render/editor.**

## Deferred (M1b — pairs with M2)
- **Pages-strip UI** — add/duplicate/reorder/delete canvas, per-canvas settings popover, live
  thumbnails (E4); sections rail stays via the navigator.
- **Storage wiring** — load/save documents as v2 (read via `normalizeGridDocument`); single-canvas
  pages keep saving the v1 shape until opted in.
- **Multi-canvas public render** — a `GridDocumentRenderer` that renders each canvas as a full-height
  `data-canvas` segment in order, with a **single** document-level runtime-injection pass (so a
  multi-canvas page doesn't double-inject `forms.js`/`carousel.js`/etc.).
- **Nested-id deep remap** on duplicate (reuse the editor deep-clone).

## Next
M2 (page modes & transitions) builds directly on this model + the M1b render. In the recommended order,
M2 follows M1; F3 (multi-step forms) also depends on this (steps = canvases).
