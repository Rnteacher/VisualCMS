# Site Layout Assignment Resolver (Header / Footer Slots)

**Phase:** X5
**Date:** 2026-05-31
**Status:** Complete. Resolver + composition layer added; both public routes compose assigned header/footer around the page. Page-scoped QA assignments verified on the scratch page; four real pages confirmed unaffected. No migration, no UI, no packages.

---

## 1. Purpose

Phase X5 adds the runtime/server foundation for **global header/footer slots**: a page render can resolve the reusable component assigned to the `header` and `footer` slots (from `site_layout_assignments`, created in X2) and compose them around the page layout — assigned-header + page + assigned-footer.

This is the "site chrome composed by the renderer" model from Phase 6AQ §6: header/footer are not page content, they are assigned by rule and resolved server-side before render. The public renderer stays RGL-free.

No editor UI, no assignment picker, and no automatic conversion of the existing manual nav/footer sections on the real Chamama pages.

---

## 2. Relationship to 6AQ / X2 / X3 / X4

| Phase | Contribution | X5 dependency |
|-------|--------------|---------------|
| **6AQ** | Documented the three concepts (section patterns / reusable components / global slots) and the composed-render model. | Defines the target behavior. |
| **X2** | Created `reusable_components` + `site_layout_assignments` tables, pure types, validators, and CRUD helpers incl. `getActiveSiteLayoutAssignmentsForSlot`. | Provides the assignment rows + `validateReusableComponentLayoutJson`. |
| **X3** | `componentInstance` widget + public rendering; `collectReusableComponentIds`; `resolveReusableComponents` (published + non-archived + validated). | Slot resolver reuses `resolveReusableComponents`; composition reuses the read-only render path. |
| **X4** | Component editor route; extended media collection (`collectMediaAssetIdsFromSections`, `resolveMediaAssetsByIds`). | X5 collects media from header + page + footer using these helpers. |
| **X5** | Slot resolver + composition layer; both public routes compose assigned header/footer. | — |

---

## 3. Assignment Resolution Rules

Implemented as a pure module (`src/lib/content-engine/site-layout-assignment-resolve.ts`) + a server-only resolver (`resolveSiteLayoutSlotsForPage` in `src/lib/cms/site-layout-assignments.ts`).

**Inputs (render context):** `pageId?`, `routeBase?`, `contentTypeId?`. Different routes supply different subsets.

**Matching (`assignmentMatchesContext`):**
- `all` → always matches.
- `page` → matches when `context.pageId === assignment.pageId`.
- `route_base` → matches when `context.routeBase === assignment.routeBase`.
- `content_type` → matches when `context.contentTypeId === assignment.contentTypeId`.
- A scoped assignment whose target is absent in the context never matches.

**Precedence (`compareSiteLayoutAssignmentPrecedence`):**

1. **Scope precedence (primary, most specific wins):** `page` > `content_type` > `route_base` > `all`.
2. **Priority (within the same scope): HIGHER priority wins.**
   - *Chosen convention:* the X2 migration comment and `getActiveSiteLayoutAssignmentsForSlot` already established "higher priority wins" (`priority desc`). X5 keeps that for consistency with the shipped schema/helper. (The X5 brief recommended "lower priority wins" but explicitly marked the rule as choose-and-document; higher-wins is chosen and documented here.)
3. **Tie-break (same scope AND same priority):** most recently created assignment wins (`createdAt` descending). Deterministic.

**Candidate ordering & component validity:** `orderSiteLayoutAssignmentCandidates` returns the matching candidates for a slot ordered best-first. The server resolver then iterates that ordered list and picks the **first candidate whose component is published, non-archived, and layout-valid** (verified via `resolveReusableComponents`). An unusable top candidate (missing / draft / archived / invalid-layout) is skipped so a lower-precedence-but-valid assignment can still win.

**Safety:** only `is_active = true` assignments are considered (DB filter + defensive pure filter). The resolver never throws; any DB error returns `{}` so the page renders without a header/footer rather than crashing.

---

## 4. Rendering / Composition Flow

`SiteLayoutComposition` (`src/lib/grid-cms/renderer/SiteLayoutComposition.tsx`) renders:

```
<div data-site-layout-slot="header"> GridPageRenderer(headerSections) </div>   (if assigned)
<div data-site-layout-slot="page">   GridPageRenderer(pageLayout)     </div>
<div data-site-layout-slot="footer"> GridPageRenderer(footerSections) </div>   (if assigned)
```

- Header/footer are rendered through the **same** `GridPageRenderer` path by wrapping their `GridSection[]` into `{ version: 1, sections }`. One render path, RGL-free.
- Header/footer receive an **empty** `reusableComponents` map: a `componentInstance` inside a header/footer component renders nothing. This caps nesting at one level and avoids recursive resolution (documented limitation).
- The shared `mediaAssets` map (collected from header + page + footer + resolved page componentInstances) is passed to every layer.
- Header/footer internals are read-only site chrome; the host page layout is never mutated.
- The `data-site-layout-slot` attributes are stable hooks for QA / future styling; no semantic `<header>`/`<footer>` wrappers were added to avoid conflicting with the existing preview chrome.

---

## 5. Preview Route Behavior (`/preview/[slug]`)

1. Load published page; apply existing entry-binding resolver if query params present.
2. Collect page `componentInstance` IDs → `resolveReusableComponents`.
3. `resolveSiteLayoutSlotsForPage({ siteSlug, pageId: page.id })` → `{ header?, footer? }`.
4. Collect media IDs from header + page + footer + resolved page components → `resolveMediaAssetsByIds` (one query).
5. Render `SiteLayoutComposition` (header + page + footer).

If no assignment matches, header/footer are absent and the page renders exactly as before X5.

---

## 6. Public Single Route Behavior (`/[routeBase]/[entrySlug]`)

Mirrors the preview route, with a richer context:

1. Resolve active single template by `routeBase`; load published template page; load published entry; apply bindings.
2. Collect page componentInstance IDs → resolve components.
3. `resolveSiteLayoutSlotsForPage({ siteSlug, pageId: page.id, routeBase: template.routeBase, contentTypeId: template.contentTypeId })`.
4. Collect media from header + page + footer + page components → resolve once.
5. Render `SiteLayoutComposition`.

This gives content single pages the full scope precedence: a `content_type`- or `route_base`-scoped header/footer can target all entries of a type/route, overridden by a `page`-scoped assignment on the template page, all falling back to `all`.

---

## 7. QA Data Used

To avoid duplicating header/footer on the four real pages (which still carry their manual nav/footer sections), QA used **page-scoped** assignments targeting only the X3 scratch page.

| Item | Value |
|------|-------|
| Header component | `X5 Header — QA` (`ed01da09-27e9-438b-991b-140533be60b1`, published) — one heading section, text "X5 כותרת עליונה מוקצית" |
| Footer component | `X5 Footer — QA` (`b04aa9ed-1bc4-49cb-b214-664deeffbb78`, published) — one heading section, text "X5 כותרת תחתונה מוקצית" |
| Header assignment | slot `header`, scope `page`, page = `component-instance-scratch` (`0b0e1c2f-…`), priority 100 |
| Footer assignment | slot `footer`, scope `page`, same page, priority 100 |

These rows remain in the local DB. Because both assignments are **page-scoped to the scratch page only**, they have no effect on `home-draft`, `about`, `projects`, or `contact`. No `scope='all'` assignment was created (that would duplicate header/footer on the real pages, which still have manual nav/footer).

---

## 8. QA Results

Programmatic QA via temporary script (deleted after run): **37/37 checks passed.**

**Scratch page (`/preview/component-instance-scratch`):**
- HTTP 200.
- Assigned header content present and appears **before** page content.
- Assigned footer content present and appears **after** page content.
- `data-site-layout-slot` markers present and correctly ordered (header < page < footer).
- Page `componentInstance` (the X3 QA CTA) still renders.
- No RGL, no credential leakage, no runtime error marker.

**Real pages (`home-draft`, `about`, `projects`, `contact`):**
- All HTTP 200.
- No X5 QA header/footer injected (page-scoped isolation confirmed).
- No RGL, no runtime error marker.

**Build/validation:** `npx next typegen` ✅, `npx tsc --noEmit` ✅, `npm run build` ✅. New assertions: `site-layout-assignment-resolve.assertions.ts` (29) pass; all existing suites pass. Hebrew scan ✅ (no new strings — composition uses data attributes), RGL full-presence ✅ (editor only), RGL boundary ✅, package diff ✅ none, no new migration.

Browser QA was not performed (public route HTTP/HTML QA was sufficient for the server-side composition; no editor UI was added in X5).

---

## 9. Limitations

| Limitation | Detail |
|------------|--------|
| **No assignment UI** | Assignments are created via DB/scripts only. No picker, no list, no admin screen (deferred to X6). |
| **No component picker** | Unchanged from X4 — componentId management is DB/text-based. |
| **Nested components in slots render nothing** | A `componentInstance` inside a header/footer component is suppressed (empty `reusableComponents` map). One-level composition only. |
| **Slot component media is depth-1** | Media inside a slot component's direct widgets is resolved; media inside a (suppressed) nested componentInstance is not. |
| **Real pages still have manual nav/footer** | X5 did not convert or remove them. Enabling an `all`-scoped header/footer would duplicate chrome on real pages — intentionally not done. |
| **No `<header>`/`<footer>` semantics** | Slots render inside `data-site-layout-slot` divs to avoid conflicting with existing preview chrome. |
| **No caching** | Assignments + components are resolved per request. Correctness over micro-optimization for this phase. |
| **No override of which media query runs** | Header/page/footer media IDs are merged and resolved in a single query, but resolution is not memoized across requests. |

---

## 10. Recommended Next Step

- **X5-QA (browser):** authenticated visual confirmation of slot composition and a real-page assignment dry-run, if a session is available.
- **X6 — Assignment UI:** a small admin screen to create/scope/deactivate header/footer assignments and a component list/picker, replacing DB-only management.
- **Or pause component work** and migrate the real Chamama pages' manual nav/footer to assigned slot components (one `all`-scoped header + footer), removing the per-page copies — only after owner approval, since it changes real-page composition.
