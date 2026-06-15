# /admin/site-layout Retired — Phase H1 (final slice)

**Phase:** H1 (Master Implementation Plan Track H / vision §20) · **Date:** 2026-06-13
**Status:** **Complete — H1 is now fully done.**

This is the last remaining H1 slice: "the `/admin/site-layout` page dissolves into unit settings."
The standalone site-layout admin page is **retired** — header/footer assignment now lives entirely
**in-editor**, and the page forwards to the design-units library.

## Finding: the rest of H1 was already shipped

While scoping this slice, the other two H1 "remaining" items turned out to **already exist** (the
prior status notes were stale/conservative):

- **Assignment-into-unit-settings UI** — `DesignUnitAssignmentPanel` (a complete in-editor panel:
  publish gate, create `scope=all`/`page` assignments, list active, deactivate) is wired into
  `ComponentEditorShell` as the unit-settings rail for `header`/`footer` units, backed by the
  per-component routes `/admin/components/[id]/assignments(.../deactivate)`.
- **Locked editor slot previews** — `GridVisualEditor` already renders the resolved header/footer as
  read-only `data-editor-site-layout-slot` previews around the page canvas, with an "edit unit" link
  (`?from=site-layout`).

So only the page-retirement remained.

## Shipped (this slice)

- **`/admin/site-layout` → redirect.** The page is now a one-line server component that
  `redirect("/admin/design-units")` (Next `redirect` from `next/navigation`, 307 — reversible). Old
  bookmarks/links keep working; the heavy assignments table / create form UI is gone.
- **Sidebar.** Removed the "פריסת אתר" (`navSiteLayout`) nav entry + its now-unused `LayoutIcon`
  import. The design-units library (`navLibrary → /admin/design-units`) is the unit hub.
- **Back-link.** The component editor's `from=site-layout` back-link now targets
  `/admin/design-units` (label `backToSiteLayout` reworded to "back to the design-units library").
- **Untouched.** The assignment **API** (`/admin/site-layout/assignments`,
  `/admin/components/[id]/assignments`) and the whole resolution pipeline are unchanged — the
  in-editor panel still uses them.

### Validation
`site-layout-retired.assertions.ts` (8): page redirects to `/admin/design-units` + drops the old
table; sidebar has no `/admin/site-layout` link but keeps `/admin/design-units`; the component-editor
back-link points to the library; `ComponentEditorShell` still wires `DesignUnitAssignmentPanel`. tsc
✓, build ✓ (route still emitted as a redirect), full sweep ✓, Hebrew/RGL scans clean. **No
migration, no package.**

## Note / deferred
- The old `CreateAssignmentForm` / `DeactivateAssignmentButton` components (and `he.admin.siteLayout`
  strings) are now **orphaned** (no longer imported) but still compile; left in place as low-risk
  dead code rather than churning a working assignment API. Safe to delete in a later cleanup.
- **Per-header behaviour override** (vs. the site-level `SiteTheme.chrome.headerBehavior`) remains a
  future enhancement — it needs per-unit settings storage (header units store only `GridSection[]`).

## Next
H1 is complete. Next H-track work: H2 unit-panel mega menus, or H3 (single/listing templates).
