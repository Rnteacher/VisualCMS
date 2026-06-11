# Card and CardsGrid Container Model

**Phase:** X7N-B (docs / planning) - **Date:** 2026-06-05
**Status:** Architecture decision document. No application code, schema change,
DB migration, package change, editor UI, or renderer behavior change.

Related foundations:
[design-unit-and-widget-expansion-map.md](design-unit-and-widget-expansion-map.md),
[nested-container-widgets-plan.md](nested-container-widgets-plan.md), and
`src/lib/grid-cms/containment-policy.ts`.

---

## 1. Purpose

Decide what "Card" and "Cards/Grid" mean before implementing another compound
surface.

The key decision: **build a local CardsGrid Container Widget first**, and defer
the linked Card Design Unit until the containment graph is validated by the
editor/routes that insert or save linked components.

This document does not implement Card UI, does not enable nested
`componentInstance`, does not change the legacy `cards` widget, and does not add
Forms, packages, tables, migrations, assignments, or renderer behavior.

---

## 2. Current Legacy Cards Widget

The current `cards` widget is a static, flat compound widget:

- `WidgetType`: `cards`.
- Props: section-level `title`, `intro`, `columns`, and `items[]`.
- Each item is a simple prop bag: title, text, optional image/media reference,
  optional link label/href.
- The public renderer is `CardsWidget`, a zero-JS, RGL-free CSS grid.
- `WidgetRenderer` resolves card image media assets upstream and passes plain
  image URLs to the renderer.
- It is manually authored inline; there is no nested canvas, no per-card widget
  composition, no Card source record, no link to reusable components, and no
  data binding.

This widget is still useful for "three feature cards on a page" and must remain
valid for existing layouts. X7N-B does not migrate, rename, or remove it.

---

## 3. Three Card Concepts

There are three different concepts that should not be conflated:

1. **Legacy `cards` widget** - a simple static card list with flat item props.
   Good for quick feature cards. No nested layout and no central reuse.

2. **Local `cardsGrid` Container Widget** - one host widget whose props contain
   local card records, each with `sections: GridSection[]`. Authors edit each
   card through the existing focused nested-container editor model. The content
   is local to the host page/component.

3. **Linked Card Design Unit** - a future reusable `card` design-unit kind backed
   by `reusable_components`, placed as sealed `componentInstance` references
   inside a grid or data-driven list. Source edits propagate to all instances.

The MVP should target concept 2. Concept 3 is valuable, but it requires safe
nested linked components.

---

## 4. Why Not Linked Card First

A standalone Card Design Unit placed one card at a time is mostly a small
component. Its real value appears when a grid repeats many Cards, keeps them
consistent, or binds them to content entries.

That requires nested linkage:

```text
page -> cardsGrid -> componentInstance(card)
```

The pure containment policy from X7N-A can reason about this shape, but
production insertion/save paths do not yet build and validate the full
`ComponentReferenceGraph` from `reusable_components`. Until that is wired:

- nested `componentInstance` remains disabled by default;
- route/editor validation cannot yet reject every persisted cycle before save;
- the public renderer still uses structural `depth >= 1` fail-safes, not a full
  graph-aware render plan;
- a Card that references a CardsGrid that references the Card is still a product
  model risk, even if runtime fail-safes avoid infinite rendering.

Therefore linked Card should wait until graph validation is enforced at the
authoring boundaries.

---

## 5. Recommended MVP: Local CardsGrid Container Widget

Implement **`cardsGrid` as a Container Widget**, separate from legacy `cards`.

MVP shape:

- One outer widget in the host section.
- Props hold local `cards[]`.
- Each card has stable id, optional title/label metadata, and
  `sections: GridSection[]`.
- MVP uses exactly one section per card, typed as `GridSection[]` for future
  expansion.
- Default instance creates three cards.
- Nested card content uses the same focused editor mode as Tabs/Accordion: one
  active RGL canvas at a time, shared left palette, shared right inspector.
- Nested palette is leaf-only and policy-derived.
- Public rendering is RGL-free CSS grid; each card's nested sections render via
  the existing `SectionRenderer`.

Naming recommendation:

- Keep `cards` = legacy simple widget.
- Add `cardsGrid` = editable local card grid container.
- Later add `card` = linked reusable Design Unit kind, only after graph
  validation is wired.

---

## 6. Data Model

Recommended additive schema:

```ts
export type CardsGridColumns = 2 | 3 | 4;
export type CardsGridGap = "sm" | "md" | "lg";
export type CardsGridCardAspect = "auto" | "equal";

export type CardsGridCard = {
  id: string;
  title?: string;
  sections: GridSection[]; // MVP: exactly one section.
};

export type CardsGridWidgetProps = {
  cards: CardsGridCard[];
  columns?: CardsGridColumns;
  gap?: CardsGridGap;
  cardAspect?: CardsGridCardAspect;
};
```

Model rules:

- No DB migration. Nested card layouts live in `widget.props`, same as Tabs and
  Accordion.
- No raw RGL keys are persisted; nested placements stay canonical
  `col/row/colSpan/rowSpan`.
- Card ids, section ids, nested widget ids, and nested placement widget ids must
  be regenerated on duplicate and section-pattern insert.
- Maximum cards: 12 in MVP.
- Maximum sections per card: 1 in MVP.
- Maximum nested widgets per CardsGrid: reuse the container cap unless owner
  chooses a tighter cap.
- Default nested content should be ordinary widgets, not a special card markup
  DSL.

Recommended allowed nested widgets for MVP:

```ts
heading, text, richText, image, button, divider, spacer, icon
```

Explicit MVP exclusions inside cards:

- `componentInstance`
- `cardsGrid`
- `tabs`
- `accordion`
- legacy `cards`
- `nav`
- `dynamicField`
- `gallery`
- `video`
- `embed`
- legacy `hero`
- legacy `cta`
- future form fields

This keeps CardsGrid aligned with the current conservative nested-panel policy.

---

## 7. Editor Model

Reuse the existing focused nested-container editing model.

Host scope:

- CardsGrid is one draggable/resizable outer grid item.
- The host preview is read-only and pointer-safe, like Tabs/Accordion previews.
- The normal inspector content tab manages card rows: active card, add, rename,
  duplicate, delete, reorder, columns, gap, and aspect mode.

Nested card scope:

- "Edit card content" enters a focused nested scope for one card.
- The central canvas edits that card's single nested section with
  `GridVisualSectionEditor`.
- The same `EditorLeftSidebar` is used with host tools hidden, linked components
  hidden, and the restricted allowed widget types.
- The same `EditorRightInspector` edits selected nested widgets, including
  Content/Design/Advanced.
- Save remains the single host page/component save. Nested card edits mutate the
  CardsGrid props inside the same layout.

Selection path can reuse the generic nested-container shape, with `panelId`
renamed conceptually to `cardId` only if the code benefits from a more generic
`itemId`/`slotId` abstraction. Do not refactor Tabs/Accordion just to rename
working concepts unless CardsGrid implementation makes that duplication costly.

---

## 8. Public Renderer Model

CardsGrid should render with no client JavaScript and no RGL:

- Root wrapper: `data-widget="cardsGrid"` for diagnostics/assertions.
- Outer layout: CSS grid using fixed allowlisted classes or safe inline grid
  template values.
- Responsive behavior: 1 column on mobile, up to 2 on tablet, configured 2/3/4
  on desktop.
- Each card renders as an `<article>` or neutral block depending on final
  semantics. Prefer `<article>` when card content is self-contained.
- Each card's `sections` render through the existing `SectionRenderer`.
- Empty or malformed cards render safe placeholders publicly or nothing,
  consistent with existing widget behavior.
- The renderer must pass through `mediaAssets` so nested image widgets resolve.
- Do not add a client island, carousel behavior, masonry, filters, pagination,
  data fetching, or entry-list behavior in the MVP.

The renderer's existing structural guard should reject accidental nested
CardsGrid inside CardsGrid in the same spirit as Tabs/Accordion.

---

## 9. Containment Policy Use

X7N-A gives the project a pure policy layer, but X7N-B should keep the first
implementation conservative.

For the local CardsGrid MVP:

- Add `cardsGrid` to container-widget classification when implementation begins.
- Keep `componentInstance` disallowed in CardsGrid card sections.
- Keep nested container widgets disallowed.
- Derive the CardsGrid nested palette from the same policy allowlist used by
  Tabs/Accordion unless the owner explicitly approves a broader card palette.
- Extend layout edge extraction to descend into `cardsGrid.cards[].sections[]`.
- Extend disallowed-edge detection to flag illegal nested links/containers inside
  CardsGrid.

For future linked Card:

- Add a `card` design-unit kind only after editor/routes build the
  `ComponentReferenceGraph` from reusable component layouts.
- Enforce `canInsertComponentInstance` at insert time and save/publish time.
- Validate graph depth/cycles for source components and target pages.
- Keep renderer fail-safes, but do not rely on renderer fail-safes as the only
  containment boundary.

---

## 10. Legacy Compatibility

Legacy `cards` remains:

- registered in `WidgetType`;
- available wherever current profiles allow it;
- rendered by `CardsWidget`;
- persisted with the current flat prop model;
- supported by media traversal and duplication behavior;
- not auto-migrated to CardsGrid.

Author-facing naming should make the distinction clear:

- **Cards** or **Simple cards** - current flat widget.
- **Cards Grid** or **Editable cards grid** - new local container widget.
- **Card** - future linked design unit, not shipped with the MVP.

No migration is recommended. A future optional conversion helper could copy flat
card item data into starter CardsGrid cards, but that should be explicit and
loss-aware because flat card fields do not map perfectly to composed layouts.

---

## 11. Implementation Roadmap

**X7N-C - CardsGrid local container MVP**

- Add `cardsGrid` type and props additively.
- Extend registry, defaults, container helper classification, deep clone,
  normalization, media traversal, and section-pattern insert safety.
- Add inspector content editor for card management.
- Reuse focused nested editing with shared sidebar/inspector.
- Add public RGL-free CardsGrid renderer.
- Add assertions for schema/registry, nested allowlist, duplicate id
  regeneration, media traversal, renderer no-RGL/no-JS markers, and policy
  disallowed-edge detection.

**X7N-D - Card Design Unit profile planning / activation**

- Decide whether the reusable Card model is ready to activate or should remain
  planning-only.
- If activated, add a `card` design-unit profile backed by
  `reusable_components.category = "card"` with a constrained card-tile canvas.
- Keep linked insertion into CardsGrid disabled unless route/editor graph
  validation is already enforced.
- Define the Card palette separately from CardsGrid local nested cards; do not
  assume every local CardsGrid card is a linked Card source.

**X7N-E - Controlled linked Card insertion into CardsGrid**

- Build reusable-component reference graph in editor/route save paths.
- Enforce `canInsertComponentInstance` and `validateContainmentGraph`.
- Add owner-visible failure messages in `he.ts`.
- Keep public renderer structural fail-safes.
- Enable linked Card insertion inside CardsGrid only after direct and indirect
  cycle checks, max-depth checks, and save/publish validation are active.
- Decide whether CardsGrid supports local cards, linked cards, or both with a
  mode switch. Do not silently mix storage models.

**X7N-F - QA / polish and optional legacy helper**

- Owner QA pass for nested editing ergonomics.
- Improve card reorder if needed.
- Refine equal-height/aspect behavior and empty-card UX.
- Consider an explicit, loss-aware helper that converts legacy `cards` data into
  starter local CardsGrid cards.
- Keep legacy `cards` valid even if a helper exists.

**Later - Content Engine card lists**

- Entry List / Archive Grid should use templates, dynamic widgets, and/or linked
  Card only after the Content Engine track is ready.

---

## 12. Open Owner Questions

1. Should the MVP card count cap be 12, or should it stay lower for authoring
   performance?
2. Should CardsGrid allow only image/heading/text/button-style cards in MVP, or
   is rich text required immediately?
3. Should legacy `cards` remain in the main palette after CardsGrid ships, or
   should it move to a compatibility/legacy grouping?
4. Should CardsGrid cards have an explicit whole-card link setting, or should
   authors compose links with Button widgets only in MVP?
5. Should equal-height cards be a required MVP option, or is natural height
   acceptable first?
6. When linked Card ships, should a CardsGrid instance mix local and linked cards,
   or should the mode be exclusive per widget?
7. Should media widgets become allowed inside cards after MVP, or should cards
   stay image-only for predictable layout?

---

## 13. Recommendation

Proceed with **local CardsGrid Container Widget** as the first implementation.

This gives authors the useful capability now: editable, composed cards inside a
responsive grid, using the nested-container editor model that already exists. It
does not require nested linked components, does not require a new table, does
not touch Header/Footer/Hero/CTA, does not affect assignments, and does not risk
linked recursion.

Defer **linked Card Design Unit** until graph validation is wired into
editor/routes. At that point, Card becomes a strong reusable primitive for
archive grids, entry lists, and centrally managed card libraries. Before that,
shipping it would add model complexity without enough safety or product value.

---

## 14. X7N-C Implementation Note

**Status:** Shipped local `cardsGrid` Container Widget MVP.

Implemented the recommended local model:

```ts
type CardsGridCard = {
  id: string;
  title?: string;
  sections: GridSection[];
};

type CardsGridWidgetProps = {
  cards: CardsGridCard[];
  columns?: 2 | 3 | 4;
  gap?: "sm" | "md" | "lg";
  cardAspect?: "auto" | "equal";
};
```

Key implementation decisions:

- `cardsGrid` is a new canonical widget type, separate from legacy `cards`.
- Defaults create 3 local cards, each with exactly one nested section.
- Nested cards use the same conservative leaf allowlist as Tabs/Accordion:
  heading, text, richText, image, button, divider, spacer, icon.
- `componentInstance`, nested containers, legacy `cards`, nav, dynamicField,
  gallery, video, embed, legacy hero/cta, Forms, and linked Card units remain
  disabled inside CardsGrid cards.
- Pure helpers normalize, repair malformed data, enforce a 12-card cap, strip
  raw RGL keys, regenerate nested IDs on clone/duplicate/pattern insert, and
  collect nested image media assets.
- The editor reuses the existing focused nested-container mode: one editor shell,
  one `EditorLeftSidebar`, one `EditorRightInspector`, and one active RGL canvas.
- The public renderer is RGL-free and zero-JS, renders `data-widget="cardsGrid"`,
  uses responsive CSS grid columns, and renders nested card sections through
  `SectionRenderer`.
- The containment policy now classifies `cardsGrid` as a container and descends
  into `cardsGrid.cards[].sections[]` for edge/disallowed-edge detection.
- Legacy `cards` remains registered, rendered, valid, and unmigrated.

Validation:

- `next typegen` passed.
- `tsc --noEmit` passed.
- `npm run build` passed after a sequential rerun (the first build attempt raced
  with parallel `next typegen` on `.next/types`).
- All 47 assertion suites passed, including new `cardsgrid-widgets.assertions.ts`.
- Hebrew scan clean.
- RGL boundary scan clean; full RGL scan still reports only
  `GridVisualSectionEditor.tsx`.
- Scratch public QA passed with CardsGrid + legacy `cards`: preview HTTP 200,
  `data-widget="cardsGrid"`, CSS grid, nested link content, nested image via
  `/media/<id>`, legacy cards rendering, no public RGL/editor/runtime markers,
  real page section counts unchanged, assignment count unchanged, scratch cleaned.

---

## 15. X7N-D Decision Note

**Status:** Card Design Unit activated as a **source-only** reusable component.

Decision:

- Activate `card` as an active design-unit kind backed by
  `reusable_components.category = "card"`.
- Keep linked Card insertion into `cardsGrid` disabled.
- Keep nested `componentInstance` disabled.
- Keep CardsGrid storage local (`props.cards[].sections[]`) and unchanged.
- Keep legacy `cards` unchanged and unmigrated.

Reason:

Card is now useful as a source authoring unit only because the insertion surface
can be kept unambiguous. The page linked-components route now applies an
explicit category allowlist (`general`, `hero`, `cta`), so published Card units
do not appear as ordinary page-level linked components. Header/Footer remain
excluded there as assignment-only units. CardsGrid nested insertion still uses
the conservative leaf allowlist and cannot insert linked Card.

Implemented profile:

- `kind: "card"`, active.
- Backing: `reusable_components.category = "card"`.
- Canvas: `card-tile`, capped to 420px desktop width with 260px suggested
  minimum height; tablet/mobile still use the existing canvas resolver caps.
- Allowed widgets: heading, text, richText, image, button, divider, spacer, icon.
- Linked insertion inside Card: false.
- Settings groups: `componentMetadata` only.
- No assignment group and no site-layout behavior.

Create/edit/publish:

- `/admin/components/create?kind=card` creates a draft Card source with a compact
  primitive starter layout (icon, heading, short text, button) and complete
  desktop/tablet/mobile placements.
- The existing `/admin/components/[componentId]` editor shell opens Card with
  the `card-tile` profile.
- Publish supports Card unless archived and only flips lifecycle status; it does
  not insert, assign, or mutate pages.
- `/admin/design-units` shows Card as an active source type and lists Card units
  with no assignment action.

Next step:

**X7N-E** should wire graph-aware linked Card insertion into CardsGrid only after
the editor/routes validate source graphs, cycles, depth, and save/publish
boundaries. Until then, Card remains source-only.

---

## 16. X7N-E Implementation Note

**Status:** Shipped controlled linked Card insertion into CardsGrid.

**Storage model (additive dual-mode).** `CardsGridCard` is now:

```ts
type CardsGridCardMode = "local" | "linkedCard";
type CardsGridCard = {
  id: string;
  title?: string;
  mode?: CardsGridCardMode; // absent ⇒ legacy local
  sections: GridSection[];  // local content; [] for linked
  componentId?: string;     // linkedCard source (published category "card")
};
```

Normalization rules (`normalizeCardsGridCards`):

- missing/invalid `mode` → `local`;
- `local` keeps/repairs `sections` (drops disallowed nested widgets, strips raw
  RGL, dedupes ids) — unchanged X7N-C behavior;
- `linkedCard` uses `componentId` (trimmed; invalid → `undefined`) and is forced
  to `sections: []` so the linked source is the single content of truth;
- 12-card cap unchanged; legacy local cards are **not** migrated;
- duplicate (`deepCloneCardsGridProps`) and section-pattern insert regenerate
  card/section/widget/placement ids but **preserve** linked `componentId`.

**Graph + validation rules.** Pure helpers in `containment-policy.ts`:
`collectReusableComponentReferenceIdsFromSections/Layout` (componentInstance +
CardsGrid linked Card refs), `buildComponentReferenceGraph`,
`validateComponentGraphForInsertion` (self-reference, direct/indirect cycle,
linked-depth cap 3, malformed → fail closed), and `findDisallowedCardSourceEdges`
(a Card source may not contain `componentInstance` or `cardsGrid`).
`collectReusableComponentIds` now descends into linked Card refs so they resolve
for render. The save/publish boundary lives in the server-only
`cardsgrid-linked-card-validation.ts` (page-layout save, component-layout save,
card publish): it rejects non-card category, draft/archived references, cycles,
depth violations, componentInstance/nested containers in CardsGrid local
sections, and disallowed widgets in Card sources. The picker route
`GET /admin/components/insertable-cards` returns safe published card metadata
only (no `layout_json`), excluding the host and cycle/depth violations.

**Still disabled.** Generic nested `componentInstance`; linked Card in
Tabs/Accordion; linked Card in the page linked-components panel; linked Card
inside a Card source; container-in-container; cardsGrid-in-cardsGrid;
Hero/CTA/Header/Footer into CardsGrid; legacy `cards` migration; Forms;
content-driven archive/list cards.

**QA/validation.** `next typegen` ✓, `tsc --noEmit` ✓, `npm run build` ✓, 49
assertion suites ✓ (new `cardsgrid-linked-card.assertions.ts`), Hebrew/RGL/
package/migration scans clean, programmatic QA (`tmp/x7ne-qa.ts`) green with
scratch rows cleaned and real page counts (5/6/5/4) + assignments (12) unchanged.

**Known limitation.** A newly-picked linked Card previews in the host editor only
after save+reload (the inspector does not resolve the source into the live editor
component map); the public preview resolves it correctly. Deferred to X7N-F.

---

## 17. X7N-F Implementation Note

**Status:** Shipped CardsGrid linked/local QA & polish. The X7N-E live-preview
limitation is **fixed**.

**Live editor resolution (fixed).** Added a card-gated editor resolver route
`GET /admin/components/card-preview-source/[componentId]` (mirrors `/resolved`
but additionally requires `category: "card"`, published, non-archived; returns
only `component` + `mediaAssets`; site fixed server-side; no service fields).
`DesignUnitVisualEditor.resolveLinkedCardSource` fetches it and merges the source
into the existing `resolvedReusableComponents`/`resolvedMediaAssets` editor maps;
the callback is threaded `EditorRightInspector → WidgetPropsEditor →
CardsGridContentEditor` (`onResolveSource`). Picking a source — and an effect that
resolves any not-yet-seeded linked card — updates the host CardsGrid preview live
without a save+reload and without resetting selection / active card / breakpoint /
dirty state. This was an **editor-state resolution gap only**; the public renderer
and route validation already worked.

**UX polish.** Inspector now shows a "linked Card" badge, a sealed-content note,
a selected-source name + status, and an unresolved-source hint; the
switch-to-local disconnect warning is retained; linked cards stay sealed (excluded
from nested-editable panels). Equal-height applies `h-full` to every card so local
and linked cards align in one grid; a missing/unresolved linked slot renders a
minimal empty `<article>` (never broken, never throws); the public renderer stays
zero-JS / RGL-free.

**Legacy `cards` → CardsGrid converter — decision: planning-only.** Not
implemented this phase (kept out of scope to avoid risk). A future *explicit*
author action (never auto-migration) would: insert a new `cardsGrid` widget whose
**local** cards each map one legacy `cards` item into primitive widgets
(image → image, title → heading, text → text, link → button); create **no** Card
source components; touch **no** existing pages; and **preserve** the original
legacy `cards` widget until the author confirms/inserts the converted copy. Legacy
`cards` remains registered, rendered, valid, and unmigrated.

**QA/validation.** `next typegen` ✓, `tsc --noEmit` ✓, `npm run build` ✓ (new
`card-preview-source` route), 50 assertion suites ✓ (new
`cardsgrid-linked-card-polish.assertions.ts`), Hebrew/RGL/package/migration scans
clean, programmatic QA (`tmp/x7nf-qa.ts`) green (resolver route accepts published
card / 404s draft+archived+general; local + linked + empty-linked + legacy render;
negatives rejected; real page counts 5/6/5/4 + assignments 12 unchanged; scratch
cleaned).

---

## 18. X7N-Fix Note — make linked-card mode discoverable in the page editor

**Owner bug.** While editing a page, the owner could not find any way to turn a
`cardsGrid` card slot into a linked Card. The feature existed at model / route /
renderer level and was wired into the page editor, but the control was not
discoverable.

**Root cause (audit).** The page editor (`/admin/pages/[pageId]/editor` →
`VisualPageEditorShell` → `DesignUnitVisualEditor`) was already fully wired:
`reusableComponents` + `onResolveLinkedCardSource` reach `CardsGridContentEditor`
through `EditorRightInspector → WidgetPropsEditor`, and the per-card mode control
rendered unconditionally. The problem was **discoverability**, not a wiring break:
(1) the mode control was a subtle `<select>` labelled "סוג כרטיסייה" buried among
per-card fields; (2) there was no section-level explanation that a card can be a
linked Card; and (3) owners naturally looked in the linked-components palette,
where Card is intentionally hidden (`/admin/components/list` category allowlist).
The legacy `StructuredLayoutEditor`/`WidgetEditorPanel` list editor is not reached
from the current page detail (it only links to "Open Visual Editor"), so it is not
part of the active flow and was left untouched.

**Fix (UI discoverability/wiring only — no feature surface change).** In
`CardsGridContentEditor`: added an intro hint above the card list explaining each
card can be Local or a Linked Card; replaced the buried mode `<select>` with a
prominent segmented **Local / Linked Card** toggle rendered for every card (before
the linked branch, never gated); and gave the empty-picker state actionable copy
("no published Card sources — create/publish a Card from Design Units first"). All
existing behavior is preserved (picker via `/admin/components/insertable-cards`,
live resolve via `onResolveSource` → `/admin/components/card-preview-source/[id]`,
"Open Card source", switch-back warning, sealed linked preview). New Hebrew strings
(`modeIntro`, `noInsertableHint`) live in `he.ts`.

**Workflow now visible.** Select a CardsGrid widget → inspector Content tab → per
card, click **כרטיס מקושר** → **בחר מקור כרטיס** (published cards only) → the
linked Card previews immediately (X7N-F resolver); local edit is hidden for that
card; "פתח מקור כרטיס" opens the source; saving persists `mode: "linkedCard"` +
`componentId`.

**QA/validation.** `next typegen` ✓, `tsc --noEmit` ✓, `npm run build` ✓, 50
assertion suites ✓ (extended `cardsgrid-linked-card-polish.assertions.ts` with the
discoverability + persist checks), Hebrew/RGL/package/migration scans clean,
programmatic QA (`tmp/x7nf-qa.ts`) green with real page counts 5/6/5/4 +
assignments 12 unchanged and scratch cleaned. No packages, migrations, storage,
renderer, or legacy-`cards` changes.

---

## 19. X7N-Fix-2 Note — legacy `cards` vs `cardsGrid` are impossible to confuse

**Owner bug.** The owner *still* could not find the Local / Linked Card toggle. The
screenshot showed legacy `cards` item fields (title, description, link, link label,
image URL, media image) — i.e. they were editing the **legacy `cards`** widget, not
`cardsGrid`.

**Root cause (audit).** `cardsGrid` had **no palette tile**. `EditorLeftSidebar`'s
`WIDGET_ENTRIES` listed a `cards` tile but no `cardsGrid` tile, even though
`cardsGrid` is in `STANDARD_PALETTE_WIDGETS` (allowed for the page/component
profiles). So the only card-like tile an owner could drag onto the canvas was the
legacy simple-cards widget. Compounding it, the two labels were nearly identical —
`cards` = "כרטיסיות" and `cardsGrid` = "רשת כרטיסיות".

**Fix (labels + palette, UI only — no feature surface change).**
- Relabeled in `he.ts`: `widgetLabels.cards` → **"כרטיסיות פשוטות"**,
  `widgetLabels.cardsGrid` → **"גריד כרטיסים"** (the inspector title uses the same
  label map). Added a `widgetDescriptions` map: `cards` describes the legacy/simple
  fixed-field list; `cardsGrid` describes "מקומי או מקושר למקור כרטיס".
- Added a distinct **`cardsGrid` palette tile** in `WIDGET_ENTRIES` right after
  `cards`, with its own 3-column + link-badge icon and a description tooltip
  (`title`). Palette **search now matches descriptions too**, so "מקושר", "גריד",
  and "כרטיס" all surface CardsGrid.
- Legacy `CardsContentEditor` now renders an amber **legacy note** + linked hint
  ("רוצים כרטיסים מקושרים? השתמשו בגריד כרטיסים"). The CardsGrid inspector
  description was rewritten to state the local-or-linked choice (the older copy
  wrongly said "ללא רכיבים מקושרים").

**What did NOT change.** Legacy `cards` is kept and unmigrated; storage model,
public renderer, validation, and the CardsGrid Local/Linked toggle are untouched;
no generic nested `componentInstance`; `cardsGrid` stays excluded from nested
Tabs/Accordion/CardsGrid palettes; no packages, no migrations.

**QA/validation.** `tsc --noEmit` ✓, `npm run build` ✓, 50 assertion suites ✓
(extended `cardsgrid-linked-card-polish.assertions.ts` block H: label/description
distinctness, tile registration + description-search, profile allow, nested
exclusion, legacy note). Hebrew/RGL/package/migration scans clean. Programmatic QA
(`tmp/x7nfix2-qa.ts`) green: registry + labels distinct, legacy cards + CardsGrid
(with a linked Card) render publicly RGL-free, page counts 5/6/5/4 + assignments 12
unchanged, scratch cleaned.

---

## 20. X7N-G Note — Card-source-only direction + editor/public render parity

**Owner feedback.** The local-vs-linked CardsGrid model is too complicated and is
not a good product model. Observed bugs: (1) a linked Card did not render in the
**editor** preview though it rendered publicly; (2) editor and public card
layout/alignment differed; (3) the owner does not want two conceptual routes.

**Root cause of the editor preview gap.** The public pipeline renders CardsGrid
through `WidgetRenderer → CardsGridWidget`, which resolves each linked card's
`componentId` from `reusableComponents` and renders the source `layoutJson`. The
**editor canvas** (`GridVisualSectionEditor.tsx`) intercepted `cardsGrid` with a
bespoke `EditorCardsGridPreview` that (a) was called **without**
`reusableComponents` and (b) had **no `linkedCard` branch** — it only iterated
`card.sections`, which are empty for linked cards. So linked cards rendered blank
in the editor. It also used different column/gap/card classes, so the editor
layout misrepresented the public output. Not a depth-guard / status / media /
sealed-frame issue — purely a separate, incomplete editor preview component. The
X7N-F resolver (`resolveLinkedCardSource` → `/admin/components/card-preview-source/[id]`)
correctly merged sources into `resolvedReusableComponents`; that map simply never
reached the cardsGrid preview.

**Fix (Part B + C — parity).** `EditorCardsGridPreview` now renders through the
**same public `CardsGridWidget`**, receiving the resolved `reusableComponents`
map and `mediaAssets`, wrapped in a `pointer-events-none` seal (internals never
selectable; outer widget stays selectable/draggable). This gives identical
columns/gap/equal-height/card-shell layout in editor and public, resolves linked
Cards immediately after selection (X7N-F) and after refresh, and mounts no RGL
(the public renderer is CSS-Grid based). The bespoke per-card editor grid was
removed.

**Product model (Part D/E/H).** CardsGrid direction is **Card-source-only**.
- The inspector no longer presents Local vs Linked as two equally-primary modes
  (the segmented toggle was removed). Card-source selection is the primary path:
  source badge, "choose/change Card source", "open Card source", sealed note, and
  a hint to create a Card under Design Units when none exist.
- New cards (`addCardsGridCard`) default to an **unresolved linked Card slot**
  (source-selection state), via the new `createUnresolvedLinkedCard` factory.
- **Backward compatibility:** existing `mode: "local"` cards still normalize,
  render, and stay editable ("Edit content"); they show a transitional
  "legacy/local content" note. No auto-conversion, no data destruction. The
  schema is unchanged (`mode: "linkedCard" | "local"`, `componentId`, `sections`).
- Save/publish validation unchanged: invalid linked refs (missing / draft /
  archived / wrong-category / cycle / depth) are still rejected; an unresolved
  slot (no `componentId`) is allowed and renders as a safe empty slot.

**Deferred (documented, not faked).**
- **Part F — "Create new Card source" from inside CardsGrid** (inline form →
  `reusable_components.category = "card"` + select + live resolve): deferred to a
  follow-up phase. It requires a new protected create route + modal + a deliberate
  draft/publish flow; out of scope for a safe single phase. Today authors create a
  Card under **Design Units**, publish it, then pick it in the grid.
- **Part G — "Create Card source from this local card"** (non-destructive
  conversion of a legacy local card to a Card source): deferred.

**Validation.** `tsc --noEmit` ✓, `npm run build` ✓, **50** assertion suites ✓
(`cardsgrid-linked-card-polish.assertions.ts` reframed block G to source-first +
new block I for editor/public render parity, sealed preview, source-only
defaults, and local backward-compat). Hebrew/RGL/package/migration scans clean
(RGL only in `GridVisualSectionEditor.tsx`, no packages, no migrations).
Programmatic QA (`tmp/x7ng-qa.ts`) green: shared source path renders linked Card,
public linked + legacy-local render, unresolved slot safe, negatives rejected,
page counts 5/6/5/4 + assignments 12 unchanged, scratch cleaned. Authenticated
browser QA was not available this session (admin routes require login).

---

## 21. X7N-H Implementation Note — inline create + legacy-local → source convert

**Status:** Shipped the previously-deferred Part F (create a new Card source from
inside CardsGrid) and Part G (convert a legacy local card into a Card source).

**New protected route.** `POST /admin/components/create-card-source`:
- Forces `category: "card"`; the site is fixed server-side (no client site id).
- Fail-closed Card-source structural check (`findDisallowedCardSourceEdges`)
  before any write — a layout containing `componentInstance`/`cardsGrid` is
  rejected `422`.
- With **no `layout`** in the body it uses the standard Card design-unit default
  (`createDefaultCardSections`) — Part F. With a **`layout`** it adopts the local
  card's `GridSection[]` — Part G.
- Creates a draft then **publishes** (reusing `publishReusableComponent`, which
  re-checks Card-source structure), so the source immediately passes the
  save/publish validation boundary and resolves into the sealed preview.
- Returns ONLY `{ ok, componentId, name }`. No `layout_json`/service fields leak;
  the editor re-resolves the sealed preview via the existing card-gated
  `/admin/components/card-preview-source/[id]` resolver.

**Draft/publish decision.** Deliberate **create-and-publish** (option 2). Card
sources have no standalone public surface — they render only when linked — so
auto-publishing is safe, matches the normal lifecycle, and avoids an unsaveable
"draft-linked" grid. No save/publish validation was weakened; draft/archived/
general/wrong-category refs are still rejected.

**Pure helper.** `linkCardsGridCardToSource(props, cardId, componentId)` sets a
slot to `mode: "linkedCard"` + `componentId` and clears `sections`. Used by both
flows. Blank id is a no-op. **Non-destructive ordering:** the inspector calls it
only **after** the route returns success, so a failed create/convert leaves the
local card (and its sections) untouched.

**Inspector UX (CardsGridContentEditor).**
- Empty/unresolved linked slot: **"צור מקור כרטיס חדש"** beside "choose source".
- Legacy `mode:"local"` card: keeps its transitional note + "Edit content", and
  adds **"צור מקור כרטיס מהתוכן המקומי"** with a note that local content is
  preserved as a new published source. Per-card in-flight + error states; no
  equal-mode Local/Linked toggle reintroduced. All strings in `he.ts`.
- Wiring: `DesignUnitVisualEditor.createCardSource` → `EditorRightInspector`
  (`onCreateCardSource`) → `WidgetPropsEditor` → `CardsGridContentEditor`
  (`onCreateSource`); on success it links the slot and live-resolves the preview.

**Stayed disabled.** Generic nested `componentInstance`; Card in Tabs/Accordion;
Card in the page linked-components panel; Card source containing
`componentInstance`/`cardsGrid`. CardsGrid → Card is still the only nested linked
edge. Legacy `cards` widget untouched; no page migration; no auto-convert of all
local cards; no new packages/tables/migrations/assignments.

**Validation.** `next typegen` ✓, `tsc --noEmit` ✓, `npm run build` ✓ (route
registered), **50** assertion suites ✓ (`cardsgrid-linked-card-polish.assertions.ts`
block J: link helper, route guarantees, inspector create/convert actions, prop
threading, containment, converted-card render). Hebrew/RGL/package/migration scans
clean. Programmatic QA (`tmp/x7nh-qa.ts`) green: create+publish+resolve; convert
preserves content into the source; failed convert leaves the local card unchanged;
unresolved slot safe; negatives rejected; Card-source-with-cardsGrid rejected;
page counts 5/6/5/4 + assignments 12 unchanged; scratch cleaned. Authenticated
browser QA was not available this session (admin routes require login).
