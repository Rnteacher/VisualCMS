# True Single Editor Shell — Phases X5.10 → X5.11

**Phase:** X5.11 (supersedes X5.10)
**Date:** 2026-06-02
**Status:** Complete. There is now exactly **one** editor implementation
(`DesignUnitVisualEditor`). The page route and the reusable-component route are
thin data/context adapters that render through it. Pages and components are
literally the same editor; differences are expressed only through config +
capabilities.

---

## 0. The single editor (X5.11 — read this first)

### The one editor component
`src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx` owns
the **entire** editor experience and is the only place the editor is assembled:

- the shell frame (`DesignUnitEditorShell`) + top bar + left sidebar + canvas +
  right inspector + sections dock,
- selected section/widget state, breakpoint/zoom, dirty + `beforeunload` guard
  (via `usePageEditorState`),
- save / publish / back plumbing (via `EditorUnitConfig`),
- drag/drop, resolved reusable-component previews, **resolve-on-insert**,
- the `componentInstance` editor frame (owned by the shared canvas
  `GridVisualSectionEditor` → `EditorComponentInstanceFrame`).

### Route adapters (data/context only)
These files must NOT assemble editor chrome or own editor behavior. They only
load data, build `EditorUnitConfig` + `DesignUnitEditorCapabilities`, and render
`DesignUnitVisualEditor`:

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — page
  adapter (also loads page-only template-preview data + active-entry context).
- `src/components/admin/components/ComponentEditorShell.tsx` — component adapter
  (holds `version`, refreshed from the save response).

A source-level regression guard
(`src/components/admin/pages/visual-editor/single-editor-boundary.assertions.ts`)
fails the build-check if either adapter imports `EditorTopBar`,
`EditorLeftSidebar`, `EditorRightInspector`, `EditorSectionsDock`,
`DesignUnitEditorShell`, `GridVisualEditor`, or `usePageEditorState` directly, or
if a second `EditorComponentInstanceFrame` appears anywhere.

### Differences allowed (via `DesignUnitEditorCapabilities` + `EditorUnitConfig`)
| capability / config | page | component |
|---|---|---|
| `canPublish` | true | false |
| `canPreviewPublic` (preview link + template selector) | true | false |
| `canEditPageSettings` (gear + settings panel) | true | false |
| `canInsertLinkedComponents` (tiles + drop + componentInstance palette) | true | false |
| `allowedWidgetTypes` (palette filter) | all | all (hook ready for future form/template-only units) |
| `config.layoutSaveUrl` / `buildLayoutBody` | `pages/[id]/layout`, `{layout}` | `components/[id]/layout`, `{layout: sections}` |
| `config.publishUrl` | `pages/[id]/publish` | — |
| `config.backHref` | `/admin/pages/[id]` | `returnTo` / site-layout / admin |
| top-bar meta | — | category + version |

### Differences NOT allowed
- A second editor component, canvas, sidebar, inspector, dock, top bar, or state
  hook for either context.
- A component-specific `componentInstance` rendering/chrome path. Existing
  `componentInstance` widgets render with the **same** modern frame + live
  preview in both contexts (one `EditorComponentInstanceFrame`, one resolved-map
  pipeline seeded from the server-resolved prop).

### componentInstance parity
Both adapters pass `reusableComponents` (server-resolved) into the single editor,
which seeds `resolvedReusableComponents` state and feeds it through
`GridVisualEditor` → `GridVisualSectionEditor` → `EditorComponentInstanceFrame`.
There is exactly one such frame and one pipeline, so a `componentInstance` looks
and behaves identically whether you are editing a page or a component. Nested
linked-component **insertion** stays disabled in component context
(`canInsertLinkedComponents: false`) because there is no recursion/depth guard
yet — but existing nested instances still render with the modern frame.

### Adding future editor features
Add them inside `DesignUnitVisualEditor` (or the shared sub-components it owns).
They then apply to **every** unit type automatically. If a feature should be
context-specific, gate it with a new field on `DesignUnitEditorCapabilities` and
set it per adapter — never by branching into a second editor. To add a new unit
type (form, header, footer, template): write a new thin adapter that builds a
config + capabilities and renders `DesignUnitVisualEditor`.

---

## (History) X5.10 — top bar + state hook unification

X5.10 unified the top bar and the state hook but left two orchestrators
(`VisualPageEditorShell`, `ComponentEditorShell`) that each independently
assembled the shell — only the page one had resolve-on-insert. X5.11 collapsed
that into the single `DesignUnitVisualEditor` above. The X5.10 notes below remain
for context.

---

## 1. Why

X5.8 claimed the component editor reused the page editor shell. Owner manual QA
rejected that: clicking *edit source* still opened a visibly different editor.
The cause was two real divergences that X5.8 left in place:

1. **Top bar** — the page editor used the shared `EditorTopBar`; the component
   editor rendered its own private `ComponentEditorTopBar` with different
   structure, labels, and meta.
2. **State** — the page editor used `usePageEditorState`; the component editor
   re-implemented the entire editor state inline (`useState` soup) with subtly
   different behaviour (router.refresh-on-save resetting selection, first-section
   selection, its own save endpoint).

Everything else (left sidebar, canvas, right inspector, section dock, the
`DesignUnitEditorShell` frame) was already shared, but the two divergences above
were enough to make it *feel* like a different product.

## 2. What changed

### Single shared state hook
`usePageEditorState` now accepts an optional `unit: EditorUnitConfig`
(`shell/design-unit-editor-context.ts`). The unit describes the only
context-specific behaviour:

| concern | page | component |
|---|---|---|
| layout save URL | `/admin/pages/[id]/layout` | `/admin/components/[id]/layout` |
| save body | `{ layout }` | `{ layout: sections }` |
| publish URL | `/admin/pages/[id]/publish` | — (none) |
| back href | `/admin/pages/[id]` | `returnTo` / site-layout / admin |
| initial selection | none | first section |
| save response hook | — | reads bumped `version` |

When `unit` is omitted the hook derives a **page** unit from `pageId`, so the
page editor behaves byte-for-byte as before. Both contexts now share the same
dirty guard, `beforeunload` guard, selection model, breakpoint/zoom state, and
save-status pattern.

One behavioural unification: component save no longer calls `router.refresh()`.
It reads the new `version` straight from the save response (via
`onSaveSuccessJson`), so a save no longer resets the user's selection — exactly
how the page editor already behaved.

### Single shared top bar
`EditorTopBar` is now context-driven by a `kind: "page" | "component"` prop. It
is the only top bar for both contexts. The full visual structure (logo, title,
status chip, save indicator, back button, undo/redo, device switcher, zoom) is
identical. Page-only controls render **only** when their props are supplied:

- publish button — only when `onPublish` is passed (pages),
- public preview link + template entry selector — only for `kind="page"` with a `slug`,
- page-settings gear — only when `onTogglePageSettings` is passed.

Component context instead passes `metaLabels` (category, version), and the
status chip falls back to a neutral style for any non-page status string.

### Component shell is now a thin adapter
`ComponentEditorShell` no longer implements any editor chrome. It:
- holds one piece of state (`version`, refreshed from the save response),
- builds the component `unit` and calls `usePageEditorState`,
- renders `DesignUnitEditorShell` + the shared `EditorTopBar` + the same
  `EditorLeftSidebar` / `GridVisualEditor` / `EditorRightInspector` /
  `EditorSectionsDock` the page editor uses.

The private `ComponentEditorTopBar` was deleted.

### Edit-source opens the unified editor with a return path
The *edit source* link on a `componentInstance` frame now navigates to
`/admin/components/[id]?returnTo=<current editor path>`. The component route
validates `returnTo` as an internal `/admin/...` path only (no open redirects)
and uses it for the back button, so editing a component's source from a page and
pressing *back* returns to that page editor.

## 3. What stays context-specific (by design)

- Title/status labels and component category/version meta.
- Save endpoint + body shape.
- Publish + public preview + template selector + page-settings: page only.
- Linked-component insertion and the `componentInstance` palette tile are hidden
  in component context (`allowComponentInstances={false}`,
  `showLinkedComponents={false}`) to avoid nested authoring; no recursion/depth
  guard exists yet, so this stays disabled.
- Section patterns (copy-on-insert) remain available in both.

## 4. Files touched

- `src/components/admin/pages/visual-editor/shell/design-unit-editor-context.ts` — **new** context contract (`DesignUnitEditorKind`, `EditorUnitConfig`).
- `src/components/admin/pages/visual-editor/usePageEditorState.ts` — optional `unit`; generalized save/publish/back + initial selection.
- `src/components/admin/pages/visual-editor/shell/EditorTopBar.tsx` — `kind`-driven; page-only controls gated; component meta + neutral status.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — passes `kind="page"` + `backLabel`.
- `src/components/admin/components/ComponentEditorShell.tsx` — rewritten as a thin adapter; `ComponentEditorTopBar` removed.
- `src/app/admin/components/[componentId]/page.tsx` — `returnTo` sanitizer; passes `backHref` + `backLabel`.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — edit-source link appends `returnTo`.
- `src/lib/i18n/he.ts` — `backToPage`.

## 5. Validation

- `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓.
- All 28 assertion suites pass (exit 0).
- Hebrew scan clean · RGL full-presence limited to `GridVisualSectionEditor` ·
  RGL boundary clean · package diff empty · migration diff empty.
- Read-only DB QA (`tmp/x8h-qa-db.mjs`): real page section counts intact
  (home-draft 5, about 6, projects 5, contact 4); no style-in-props, no raw RGL,
  no embedded component layouts.
- Component-save round-trip (`tmp/x510-qa-component-save.mjs`): a save bumps the
  reusable component `version` (3 → 4) and leaves **every** `pages.layout` row
  byte-identical; original version/layout restored.
- Public previews `/preview/{home-draft,about,projects,contact,component-instance-scratch}`
  all HTTP 200.

## 6. Limitations / next step

- Authenticated in-app browser QA of the editor routes remains blocked by the
  local `/admin/login` redirect (same as X5.8); the unification is verified by
  type/build/assertion/DB checks and code structure.
- Linked-component mini-preview is still deferred (owner deferred it explicitly).
- No recursion/depth guard yet, so linked-component insertion stays disabled in
  component context.

**Next recommended step:** owner manual re-QA — open a page editor and a
component editor side by side and confirm they are the same editor; then edit a
component's source from a page via *edit source* and confirm *back* returns to
the page editor.
