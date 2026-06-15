# Unified Insert Flow — Phase L1

**Phase:** L1 (Master Implementation Plan Track L) · **Date:** 2026-06-12
**Status:** **Core + unified mode-choice UI complete.** Canvas-drop **inline dialog** + nested-instance policy expansion deferred (rationale below).

L1 lets a published design unit be placed onto the page in one of two modes —
**local copy** (editable clone) or **global link** (sealed `componentInstance`) —
with the link path gated by the existing recursion guard.

## Key finding: the hard parts already existed

Investigation showed L1's safety-critical and clone foundations were already built
and asserted in prior phases (X7N-A/E):

- **Recursion guard** — [containment-policy.ts](../src/lib/grid-cms/containment-policy.ts):
  `canInsertComponentInstance` / `validateComponentGraphForInsertion`, cycle / self /
  depth detection, graph extraction, all fail-closed. 69 assertions already cover
  the plan's L1 checklist (self-insert, 2-cycle, 3-cycle, depth-cap, cross-host).
- **Local clone** — [section-pattern-helpers.ts](../src/lib/content-engine/section-pattern-helpers.ts)
  `cloneSectionsForPatternInsert`: full nested id remap, insert-twice safe.
- **Global insert** — `componentInstance` insertion + canvas drop already worked.

So L1 added the **seam** that unifies them, plus the **mode-choice UI**.

## Shipped

1. **Pure resolution core** — [editor-unit-drop.ts](../src/lib/grid-cms/editor-unit-drop.ts):
   - `getUnitDropCapabilities({ source, category })` — which modes a unit offers:
     pattern → local only; component → local always, global only for a page-linkable
     category (general/hero/cta); page → neither.
   - `resolveUnitDrop(req, host, idFactory?)` → discriminated result:
     `{ ok, mode:"local", sections }` (cloned via `cloneSectionsForPatternInsert`) |
     `{ ok, mode:"global", componentId, name }` (validated via
     `canInsertComponentInstance`) | `{ ok:false, code }`. Pure, fail-closed.
   - 18 assertions ([editor-unit-drop.assertions.ts](../src/lib/grid-cms/editor-unit-drop.assertions.ts)):
     capabilities matrix; local clone id-remap + input isolation + determinism;
     global allowed / cycle / depth / self-ref / missing-id / wrong-source blocks.

2. **"My Elements" panel** — [InsertLinkedComponentPanel.tsx](../src/components/admin/pages/visual-editor/linked-components/InsertLinkedComponentPanel.tsx)
   (group renamed "האלמנטים שלי"): each published component tile offers
   capability-gated **🔗 link** (`onInsertComponent`) and **📄 copy** (fetch
   `/admin/components/{id}/resolved` → `resolveUnitDrop` local → `onInsertSections`)
   buttons. Both routed through the pure core. Dragging a tile carries the link
   payload (existing canvas-drop behaviour, preserved).

3. **Alt-drag = local copy** on the canvas — [GridVisualSectionEditor](../src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx)
   `handleDrop` now branches on `e.altKey`: default drop = sealed link (existing);
   Alt-drop = `onDropComponentCopy` → resolve source + clone + append. Threaded
   through `GridVisualEditor` → `DesignUnitVisualEditor.handleDropComponentCopyIntoSection`.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `editor-unit-drop` 18), Hebrew/RGL/
package/migration scans clean. **No schema change, no migration, no new package.**

**Live QA (authenticated):** editor opens clean (no runtime error); the "My Elements"
group fetches **3 real published components**, each rendering both **link** + **copy**
buttons — the unified mode choice verified end-to-end against real data. (Interactive
drag / Alt-drag and the copy-insert mutation are left for manual checking — HTML5 drag
is not reproducible via the automation tooling.)

## Deferred

- **Canvas-drop inline dialog** (choose local/global on a no-modifier drop). The
  modifier path (Alt = copy, default = link) and the panel buttons already cover both
  modes; the dialog needs shared editor-shell state + async-resolve-on-drop. Follow-up.
- **Copy-on-drag for patterns / pages** in "My Elements." The panel currently lists
  reusable components (the units that support BOTH modes — the novel case); patterns
  keep their own local-only panel. A single combined list (with kind chips, project
  filter) can fold in once a unified design-unit list route exists.
- **Nested `componentInstance` hosting** (tabs/accordion panels). This flips
  `allowComponentInstanceInNestedPanels` in the recursion guard — an expansion of the
  recursion surface that warrants its own focused, assertion-heavy pass; intentionally
  NOT enabled here.
- **Double-click sealed instance → source with `returnTo`** (generalize from cards).

## Next
Per the recommended order, **Track B (B1 — section/widget backgrounds)** is next.
