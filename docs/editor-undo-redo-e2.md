# Editor Undo/Redo — Phase E2 (functional core)

**Phase:** E2 (Master Implementation Plan Track E) · **Date:** 2026-06-12 · **Status:** Core complete (history engine). Visual restyle → E2.1, autosave → E2.2 (both deferred).

Adds a real undo/redo history engine to the visual editor — the marquee
functional gap E2 targets. **No schema, no package, no public impact.**

## What shipped

**Pure history module (`src/lib/grid-cms/editor-history.ts`)** — snapshot-based
undo/redo over a generic `T` (`HistoryState<T>` = past/present/future):
- `initHistory`, `commitHistory`, `undoHistory`, `redoHistory`, `canUndo`,
  `canRedo`.
- **Bounded depth** (`HISTORY_LIMIT = 100`) — oldest snapshots drop off.
- **Coalescing** (`COALESCE_WINDOW_MS = 600`) — commits sharing a `coalesceKey`
  within the window collapse into ONE undo step (text typing, slider drags, a
  continuous canvas drag).
- Referential no-op guard; never mutates input.
- Fully tested by `editor-history.assertions.ts` (30+ checks: do/undo/redo,
  redo-cleared-on-branch, coalesce group/window/key-change/post-undo-reset,
  depth limit, purity).

**Hook integration (`usePageEditorState.ts`)** — the layout is now a
`useReducer` over `HistoryState<GridPageLayout>` (`present` is the live layout):
- A single internal `commitLayout(updater, coalesceKey?)` is the **only** layout
  write path; every one of the 13 mutations (add/move/resize via `updateLayout`,
  add/remove/duplicate widget, add/remove/copy section, section settings,
  widget props/style/advanced, insert pattern/component-instance) goes through
  it. Inspector text/slider/section edits pass coalesce keys
  (`props:<id>` / `style:<id>` / `advanced:<id>` / `section:<id>`); the canvas
  drag/resize path coalesces under `canvas-layout`.
- `undo()` / `redo()` + `canUndo` / `canRedo` exposed.
- Global keyboard: **Ctrl/Cmd+Z** (undo), **Ctrl/Cmd+Shift+Z** and **Ctrl+Y**
  (redo); registered once, reads a live `historyRef`, and **defers to native
  editing** when focus is in an input/textarea/select/contenteditable.
- The `[initialLayout]` effect now `reset`s history, so undo never crosses a
  reload/publish refresh.

**Top bar (`EditorTopBar.tsx` + `DesignUnitVisualEditor.tsx`)** — the previously
**disabled** undo/redo placeholders are now wired (`onUndo`/`onRedo` +
`canUndo`/`canRedo`), enabled/greyed by availability. Strings already existed
(`undoAction`/`redoAction`).

## Why the rest of E2 is deferred
`AGENT_RULES` §11 explicitly deprioritizes polishing the editor scaffolding ("a
major UX/UI redesign is expected later; do not invest heavily"). So:
- **E2.1 — Studio Soft editor restyle**: high-churn cosmetic work on a working
  editor; deferred until the editor redesign is prioritized.
- **E2.2 — Autosave (debounced draft save) + indicator**: a behavior change with
  real race-condition surface (must not race the manual save / publish flow,
  must not persist mid-edit). Deserves its own focused, tested slice rather than
  riding along with the history refactor.

The undo/redo engine is the real capability and is complete and shippable on its
own.

## New invariant
**All layout mutations go through `usePageEditorState`'s `commitLayout` (history
+ dirty).** No component may `setState` the layout outside the hook — that would
bypass undo/redo. (Editor UX Phase 3 already centralized mutations here; E2
depends on that and reinforces it.)

## Validation
`npx next typegen` ✓ · `npx tsc --noEmit` ✓ · `npm run build` ✓ · **65** assertion
suites ✓ (new `editor-history.assertions.ts`) · Hebrew scan clean · RGL boundary
clean (only `GridVisualSectionEditor.tsx`) · package diff empty · no migrations.
Authenticated browser QA of the live undo/redo (button + keyboard, coalescing
feel) is pending the project's OAuth limitation; the pure engine is exhaustively
unit-tested and the integration is tsc-clean with a single centralized write path.

## Next
Plan phase **C1** (grid precision + exact-drop) per the recommended order — or
**E2.1/E2.2** if the editor restyle / autosave are prioritized.
