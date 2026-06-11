# Design Unit & Widget Expansion Map

**Phase:** X7H (docs-only planning) · **Date:** 2026-06-03
**Status:** Decision-oriented plan for owner review. No application code, no DB
migrations, no packages, no new widgets, no new active design-unit kinds, no
renderer/editor change.

> This document decides *what* to build next and *in what shape* — Design Units
> vs Widgets vs Section Patterns vs Linked Components — and the order to build
> them. It does not implement anything. Related foundations:
> [reusable-components-and-global-slots-plan.md](reusable-components-and-global-slots-plan.md)
> (the 6AQ taxonomy), [design-unit-type-profiles.md](design-unit-type-profiles.md)
> (the typed profile model), [true-single-editor-shell.md](true-single-editor-shell.md)
> (one editor), [unified-design-units-library.md](unified-design-units-library.md),
> and [content-template-single-model-plan.md](content-template-single-model-plan.md).

---

## 1. Purpose

Give the project a single, decision-oriented map for the next product direction:

1. Which **new Design Unit kinds** to add (Hero, CTA, Card, …), in what order.
2. Which **new Widget types** to add, and the strict rule for when something
   deserves to be a widget at all.
3. A crisp, reusable rule for choosing between the four composition concepts:
   **Design Unit**, **Widget**, **Section Pattern**, **Linked Component /
   Design-Unit Instance**.

The owner direction for this map: **expand reusable visual units (Hero, CTA,
Card, …) and add modern widgets only where they carry behavior that primitives
cannot compose. Do not start Forms — Forms is a separate future system.**

---

## 2. Current State (as of X7G)

**Design-unit kinds** (`src/lib/grid-cms/design-unit-profiles.ts`):

| Kind | Active | Backing | Canvas | Insert/Assign | Linked insertion inside it |
|---|---|---|---|---|---|
| `page` | ✅ | `pages.layout` | `page-full` | — (top level) | **allowed** (page → component) |
| `component` | ✅ | `reusable_components` (category `general`) | `component-auto` | inserted as `componentInstance` | off (no recursion guard) |
| `header` | ✅ | `reusable_components` (`header`) | `header-wide-short` | **assigned** (`site_layout_assignments`) | off |
| `footer` | ✅ | `reusable_components` (`footer`) | `footer-wide` | **assigned** | off |
| `form` | ❌ future | — | `form-narrow` | — | off |
| `template` | ❌ future | — | `page-full` | — | (page-like) |

**Widgets** (`src/lib/grid-cms/schema.ts` + `widgets.ts`), 11 total:
`heading`, `text`, `richText`, `image`, `button`, `nav`, `cards`,
`dynamicField`, `componentInstance`, plus two **legacy compound scaffolds**
`hero` and `cta` (see §9).

**Composition mechanisms that already exist:**
- **Section Patterns** — `section_patterns` table; copy-on-insert; dissolve into
  ordinary widgets (`cloneSectionsForPatternInsert`).
- **Linked Components** — `reusable_components` source + a `componentInstance`
  widget holding only `componentId`; rendered read-only, sealed, edited at source.
- **Assigned slots** — `site_layout_assignments` resolves header/footer around
  the page body (header/footer are live globally at priority-200).

**Key invariants this map must preserve:** one editor
(`DesignUnitVisualEditor`); public renderer is RGL-free; RGL lives only in
`GridVisualSectionEditor.tsx`; `pages.layout` stores only the editable body;
canonical schema unchanged; Hebrew UI strings only in `he.ts`.

---

## 3. Core Taxonomy

Four concepts. Each has a different identity, storage, edit surface, and reuse
behavior. Conflating them is the main design risk this document guards against.

### 3.1 Widget
A **primitive or functional leaf** placed inside a section's grid. It *is* its
own source — there is no separate master. Edited inline in the host
inspector. One `WidgetInstance` in `section.widgets[]` with per-breakpoint
placements in `section.layouts`.
**Use when:** the thing is an atomic building block (heading, image, button) or
carries behavior/semantics/accessibility that cannot be composed from existing
primitives (§7).

### 3.2 Design Unit
A **reusable, separately-editable composition** with its own editor *context*
(same editor, different profile): canvas profile, restricted palette, settings
groups, status/publish, and an insertion or assignment behavior. Today backed by
`reusable_components` (plus `pages` for the `page` kind). Examples: page,
component, header, footer; proposed: hero, cta, card.
**Use when:** a composition should be authored once, kept consistent, and either
placed as one locked item or assigned by rule — and benefits from a tailored
authoring surface (its own canvas + palette + status).

### 3.3 Section Pattern
A **copy-on-insert composition**. After insertion it **dissolves** into ordinary,
individually-editable widgets. No back-link to a source. Stored in
`section_patterns`.
**Use when:** you want a reusable *starting layout* that each page customizes
freely, and central updates are explicitly *not* wanted.

### 3.4 Linked Component / Design-Unit Instance
A **sealed reference** to a Design Unit source, placed via a `componentInstance`
widget that stores only `componentId`. Rendered read-only inside its bounds;
internals are edited only at the source; source edits propagate (linked-live).
**Use when:** instances must stay consistent with — or protected by — their
source (a CTA reused on many pages, a global footer).

### 3.5 One-line decision rule
> **Leaf with unique behavior → Widget. Composition you customize per page →
> Section Pattern. Composition you manage centrally and place as one locked item
> → Design Unit placed as a Linked Component. Composition that frames every page
> by rule → Design Unit placed as an Assigned slot.**

---

## 4. Decision Rules

When a new "thing" is requested, walk this in order:

1. **Is it a single leaf element with unique behavior/semantics/a11y that
   primitives can't compose?** → **Widget** (§7).
2. **Is it a layout an author will customize differently on every page, with no
   need for central updates?** → **Section Pattern**.
3. **Is it a composition that should stay consistent / be managed in one place,
   placed into pages as one locked item?** → **Design Unit**, inserted as a
   **Linked Component**.
4. **Is it site chrome that should appear automatically by rule (all pages /
   route / type)?** → **Design Unit**, applied via **Assignment** (like
   header/footer).
5. **Is it really a data-driven listing of content entries?** → Content Engine
   territory (template + dynamic widgets), not a static unit/widget.

If two answers fit, prefer the **least powerful** mechanism (Widget < Pattern <
linked Design Unit) unless central consistency is a hard requirement.

---

## 5. Design Unit Candidates

Recommendation per candidate. "Backed by `reusable_components`" means it reuses
the existing component table with a new `category`, exactly as header/footer do —
**no new table, no migration**.

| Candidate | Verdict | Backing / mechanism | Canvas profile | Allowed widgets | Publish/status | Assign? Insert? | Recommended phase |
|---|---|---|---|---|---|---|---|
| **Hero** | **Design Unit** | `reusable_components` (`hero`); placed as linked `componentInstance` | new `hero-band` (wide, tall, min-h ~360) | heading, text, richText, button, image | yes | insert only | **X7I (first)** |
| **CTA** | **Design Unit** | `reusable_components` (`cta`); placed as linked `componentInstance` | new `cta-band` (wide, short/med, min-h ~160) | heading, text, button (+ optional image) | yes | insert only | **X7J (second)** |
| **Card** | **Design Unit, but deferred** | `reusable_components` (`card`); intended to live inside a future Cards/Grid container | new `card-tile` (narrow ~360–480) | heading, text, richText, image, button | yes | insert (nested) | **X7N planning only** (after recursion guard) |
| **Section / Content Block** | **Section Pattern** (not a unit) | `section_patterns` (exists) | n/a | n/a | n/a | copy-on-insert | available now; no new phase |
| **Media Block** (image+caption / image+text) | **Section Pattern** first | `section_patterns` | n/a | n/a | n/a | copy-on-insert | now; promote to unit only if central reuse demanded |
| **Testimonial / Quote Block** | **Section Pattern** first; **Design Unit** if reused widely | pattern now / `reusable_components` (`testimonial`) later | reuse `section-wide` | heading, text, richText, image | yes (if unit) | insert | later (after Hero/CTA) |
| **Feature / Benefit Block** | **Section Pattern** (it's a `cards`/grid composition) | `section_patterns` + `cards` widget | n/a | n/a | n/a | copy-on-insert | now |
| **Stats Strip** | **Section Pattern** + a new **`stats`/counter widget** | pattern composes counter widgets | n/a | n/a | n/a | copy-on-insert | widget in backlog (§8) |
| **Archive / List Item** | **Deferred → Content Engine** | template + dynamic widgets (`dynamicField`, future Entry List) | n/a | n/a | n/a | n/a | Content Engine track |
| **Form** | **Deferred → Form System** | separate track | `form-narrow` (reserved) | — | — | — | not scheduled here (§12) |
| **Template** | **Exists conceptually** (future profile) | `pages` + content templates | `page-full` | page-like | — | — | own future phase; not X7H |

**Why Hero/CTA are Design Units, not widgets:** the existing `hero`/`cta` widgets
are monolithic prop bags (`heading`, `subheading`, `ctaLabel`, `overlayOpacity`,
…). They can't be styled/recomposed with the real design controls, can't be
managed centrally, and duplicate primitives the editor already has. As Design
Units they are composed from real widgets (heading + text + button + image),
authored once, kept consistent, and placed as one locked item — which is exactly
the model 6AQ §11 recommended.

**Why Hero/CTA add no new recursion risk:** they are inserted into **pages**
(page → hero = depth 1), which the page profile already permits
(`allowLinkedComponentInsertion: true`). Hero/CTA themselves keep linked
insertion **off** (like component/header/footer) until the recursion guard exists
(§10). So shipping them needs no new containment machinery.

---

## 6. Card / Cards Decision

Card is the trickiest candidate and must not be rushed.

- **Is `cards` a widget?** Yes, and it stays. The current `cards` widget is a
  self-contained, manually-authored static grid of simple cards (title/text/
  image/link, max ~6, no data binding). It is the right tool for "a few feature
  cards on a page" and needs no change now.
- **Is "Card" a Design Unit?** Eventually, yes — a single richly-composed card
  authored once and reused. But its *value* only appears when many cards are
  driven from one place (a Cards/Grid **container** or a data source). A
  standalone Card design unit placed one-at-a-time is barely more than a small
  `component`.
- **Should a Card Design Unit be usable inside a Cards/Grid widget later?** That
  is the intended end state: a Cards/Grid container that repeats a **linked Card
  unit** (or binds Card to content entries). This is what makes Card worth being
  a distinct unit.
- **Does that require nested linked components?** **Yes** — a container holding
  multiple `componentInstance`-style references is nested linkage
  (page → cards-grid → card → …potentially → card). 
- **Does it require recursion protection?** **Yes** — see §10. Without a depth
  cap and cycle guard, a Card that references a Cards/Grid that references the
  Card is an infinite loop in both renderer and editor.
- **Is Card safe to implement now?** **No.** Card depends on (a) the recursion/
  containment guard, and (b) a decision on the Cards/Grid container + whether
  Card is static-linked or content-bound. **Hero and CTA must come first** —
  they are depth-1 inserts with zero new containment risk and deliver immediate
  value.

**Direction:** keep `cards` widget as-is; do **not** build a Card design unit
until X7N, and only after §10's guard and the Cards/Grid container model are
agreed. Document now, implement later.

---

## 7. Widget Expansion Principles

**Add a widget only when at least one is true and §7-negative is false:**
- It has **unique runtime behavior** (toggle, slide, play, fetch, copy).
- It has **semantic HTML** requirements (`<table>`, `<details>`, `<video>`,
  `<iframe>`, `<nav>`, headings hierarchy).
- It needs **special accessibility** handling (ARIA tabs/accordion, focus
  management, keyboard nav).
- It needs **special responsive behavior** the grid can't express (carousel
  reflow, aspect-locked media).
- It is **common modern website functionality** users expect as one element.
- It **cannot be cleanly assembled** from heading/text/image/button/cards.

**Do NOT add a widget when:**
- It is just a **visual grouping** of existing primitives → Section Pattern.
- It is a **managed/consistent composition** → Design Unit (linked).
- It needs a **large subsystem not ready** (form fields, payments) → defer.
- It only differs by **styling** from an existing widget → use design controls /
  `style` tokens, not a new type.

Every new widget must also: keep the public renderer RGL-free; store data only in
`props` (style under `style`, behavior under `advanced`); add its props to the
canonical schema additively; and put all UI strings in `he.ts`.

---

## 8. Widget Backlog (prioritized)

Legend — **Pri:** high / med / later · **Cx:** low / med / high · **PR:** public
renderer work · **Insp:** inspector work · **Schema:** new props ·
**Pre-Forms:** safe to build before the Form System.

### Foundation widgets
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes / dependencies |
|---|---|---|---|---|---|---|---|
| Divider / Separator | high | low | yes | yes | yes (style/orientation) | yes | Pure presentational; trivial; high everyday value. |
| Spacer | high | low | yes | yes | yes (height token) | yes | Vertical rhythm; tokenized height only (no raw px beyond tokens). |
| Icon | high | med | yes | yes | yes (icon id, size) | yes | Needs a **curated icon set allowlist** (no arbitrary SVG upload). |
| Icon + Text | med | low | yes | yes | yes | yes | Could be a Section Pattern (icon + text); add as widget only if used heavily for lists/features. |
| Badge / Label | med | low | yes | yes | yes (variant) | yes | Small token-styled pill; or a `text` style variant. Lean to widget only if semantically distinct. |
| List (ul/ol) | med | low | yes | yes | yes (items, ordered) | yes | Semantic list; richText can approximate, but a structured list widget is cleaner for authors. |

### Media widgets
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes |
|---|---|---|---|---|---|---|---|
| Video (self-hosted/file) | high | med | yes | yes | yes (src, poster, controls) | yes | `<video>`; media-asset integration. |
| YouTube/Vimeo Embed | high | med | yes | yes | yes (provider, id) | yes | Privacy-friendly facade; no third-party package — plain iframe. |
| Gallery | med | high | yes | yes | yes (items[]) | yes | Reuses media assets; responsive grid; no carousel JS in v1. |
| Carousel / Slider | later | high | yes | yes | yes | yes | Real interactivity + a11y; heaviest media widget; defer. |
| Lightbox Image | later | med | yes | yes | yes | yes | Needs modal/focus mgmt; pairs with Gallery. |

### Interactive widgets
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes |
|---|---|---|---|---|---|---|---|
| Accordion | high | med | yes | yes | yes (items[]) | yes | `<details>`/ARIA; common; no package needed. |
| Tabs | high | med | yes | yes | yes (tabs[]) | yes | ARIA tabs + keyboard nav. |
| FAQ | med | low | yes | yes | reuse Accordion | yes | Specialization of Accordion + schema.org FAQ semantics; could be a Pattern over Accordion. |
| Table of Contents / Anchor Menu | med | med | yes | yes | yes (source) | yes | Builds from section `anchorId`s; some logic. |
| Modal Trigger | later | high | yes | yes | yes | ⚠ overlaps Forms | Defer; modal infra overlaps future Form/dialog system. |

### Content / structure widgets
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes |
|---|---|---|---|---|---|---|---|
| Breadcrumbs | med | med | yes | yes | yes | yes | Best when route/Content Engine context exists; partial value now. |
| Table | med | med | yes | yes | yes (rows/cols) | yes | Semantic `<table>`; authoring UX is the hard part. |
| Timeline / Process | med | med | yes | yes | yes (steps[]) | yes | Could be a Pattern; widget if it needs connector rendering. |
| Stats / Counter | high | med | yes | yes | yes (value, label, animate) | yes | Animated count-up = unique behavior → justifies a widget. Powers "Stats Strip" pattern. |
| Pricing Table | later | high | yes | yes | yes | ⚠ leans Forms/commerce | Often pairs with checkout/forms; defer. |
| Search Box | later | high | yes | yes | yes | ⚠ needs search backend | Defer; needs a search subsystem. |

### External widgets
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes |
|---|---|---|---|---|---|---|---|
| Social Links | high | low | yes | yes | yes (links[]) | yes | Icon set + links; high value, low cost. |
| Map | med | med | yes | yes | yes (embed src) | yes | Plain iframe embed (no SDK/package) in v1. |
| Generic Embed / iframe | med | med | yes | yes | yes (url, ratio) | yes | **Security-sensitive:** strict allowlist + sandbox; no arbitrary script. |

### Content Engine widgets (depend on Content Engine + templates)
| Widget | Pri | Cx | PR | Insp | Schema | Pre-Forms | Notes |
|---|---|---|---|---|---|---|---|
| Dynamic Image | med | med | yes | yes | yes | yes | Binding-backed; extends `dynamicField` family. |
| Dynamic RichText | med | med | yes | yes | yes | yes | Binding-backed. |
| Entry List | later | high | yes | yes | yes | yes | Lists entries of a type; depends on template binding maturity. |
| Archive Grid | later | high | yes | yes | yes | yes | Entry List + Card unit; depends on Card + recursion guard. |
| Related Entries | later | high | yes | yes | yes | yes | Needs relations in Content Engine. |
| Taxonomy / Tag List | later | med | yes | yes | yes | yes | Needs taxonomy model. |

**Top of backlog (recommended first widget waves):** Divider, Spacer, Icon
(foundation) → Accordion, Tabs (interactive) → Video, YouTube/Vimeo Embed,
Gallery (media) → Stats/Counter, Social Links. All are pre-Forms-safe.

---

## 9. Hero / CTA Compatibility Strategy

**Current status of the scaffolding:** `hero` and `cta` are **legacy compound
widgets** in the registry (`widgets.ts`) — monolithic prop bags created early to
prove the binding loop (confirmed in 6AQ §11 and the single-model plan §13). They
are still rendered by the public renderer and may exist on published layouts.

**Decision:**
- **Keep `hero`/`cta` widgets as compatibility widgets for now.** Do **not**
  delete or remove them in X7H or in the Hero/CTA unit phases. Existing instances
  must keep rendering unchanged (back-compat is a hard rule).
- **New Hero/CTA Design Units are a different thing:** real compositions of
  primitive widgets (heading + text + button + image) authored in the unit
  editor, placed into pages as one locked linked item, styleable with the real
  design controls, and centrally managed — versus the old widgets' fixed,
  un-recomposable prop bags.

**Migration strategy (non-destructive, gradual):**
1. Ship Hero unit (X7I) and CTA unit (X7J).
2. **New pages prefer the Hero/CTA Design Units.** Optionally hide the legacy
   `hero`/`cta` tiles from the default palette via profile `allowedWidgetTypes`
   (they remain valid in the schema and renderer).
3. Leave existing `hero`/`cta` instances untouched; they render via literal-prop
   fallback indefinitely.
4. **Deprecate later, never abruptly:** only after the units are mature and (if
   desired) a one-time, opt-in migration helper can convert a legacy widget into
   a unit instance. No breaking change, no forced rewrite.

---

## 10. Recursion and Containment

Required **before** Card or any nested-unit feature. Document now; implement with
the first feature that needs nesting (X7N), not in X7H.

**Rules to enforce:**
- **No self-containment** — a unit may not reference itself directly.
- **No indirect cycles** — A→B→A (or longer) must be detected and rejected.
- **Max containment depth** — a hard cap (recommend **depth 3**: e.g.
  page → grid → card). Beyond the cap, insertion is blocked and render degrades
  safely.
- **Page** may contain linked Design Units (it does today: depth-1 inserts).
- **component / header / footer / hero / cta** keep linked insertion **off**
  until the guard exists (current `allowLinkedComponentInsertion: false`). The
  guard is what lets us flip any of these to `true` safely.
- **Card inside Cards/Grid** is the first real nested case and needs the full
  guard (cycle + depth + container repeat semantics).
- **Renderer must fail safe:** if a cycle or over-depth reference is encountered
  at render time, render a bounded placeholder (or nothing) — never recurse
  unbounded. The public renderer already suppresses nested `componentInstance`
  inside slots (empty `reusableComponents` map); the general guard generalizes
  that.
- **Editor must prevent invalid insertion:** the insert UI must exclude any
  source that would create a cycle or exceed depth, with a clear reason — never
  rely on the renderer alone.

**Implementation note (future):** a pure resolver
(`collectReusableComponentIds` already exists) can build the reference graph;
add a pure `validateContainment(graph, maxDepth)` helper + an editor-side
"insertable sources" filter. Pure, testable, no schema change.

---

## 11. Recommended Roadmap

Ordered for value-per-risk. Hero/CTA first (depth-1, no new infra); foundation
widgets in parallel; nesting/Card last; Forms on a separate track.

| Phase | Title | Why here |
|---|---|---|
| **X7I** | **Hero design unit MVP** | Highest-value unit; depth-1 insert; reuses the header/footer pattern (category-backed, own canvas/palette/status). No new containment risk. |
| **X7J** | **CTA design unit MVP** | Same mechanism as Hero; second-highest value. |
| **X7K** | **Foundation widgets:** Divider, Spacer, Icon | Low-cost, high-everyday-value; unblocks richer pattern/unit authoring. |
| **X7L** | **Interactive widgets:** Accordion, Tabs | First real behavior/a11y widgets; common site needs; no packages. |
| **X7M** | **Media widgets:** Video, YouTube/Vimeo Embed, Gallery | Modern media; uses existing media-asset pipeline. |
| **X7N** | **Recursion/containment guard + Card planning (then MVP)** | Build the guard (§10) first, decide the Cards/Grid container, then a Card unit. Must not precede the guard. |
| **X7O+** | **Content Engine widgets:** Dynamic Image/RichText, Entry List, Archive Grid | Depend on template-binding maturity (and Card, for Archive Grid). |
| **(separate track)** | **Form System** | Its own multi-phase track (§12). Not interleaved with the above. |

**Reasoning for the order:** (1) Hero/CTA prove the "reusable visual unit"
direction with zero new containment risk and the most owner-visible payoff.
(2) Foundation + interactive + media widgets are independent, pre-Forms-safe, and
mostly low/medium complexity — they widen the palette without subsystem
dependencies. (3) Card and anything nested waits for the guard, because shipping
nesting without it is the one path that can crash the renderer/editor. (4) Forms
is deliberately isolated so its complexity never blocks visual-unit progress.

This sequence is a recommendation; if the owner prioritizes, e.g., Stats/Social
for a marketing page, those slot cleanly into the widget waves without disturbing
Hero/CTA-first.

---

## 12. Deferred Form System

**Forms are explicitly out of scope** for this map and the X7I–X7O roadmap. The
`form` design-unit profile and `form-narrow` canvas remain **inactive
placeholders** only. Forms will be planned as a **separate, dedicated track**
because they require subsystems none of the above need:

- form-field widget family (input, textarea, select, checkbox, radio, file),
- validation + error model, submission handling + storage, spam/abuse
  protection, email/notification delivery, success/redirect flows, and privacy/
  consent + security review.

Do not add form-field widgets, submission endpoints, or a form editor as a side
effect of any X7I–X7O phase. Modal Trigger, Pricing Table, and Search Box are
flagged in §8 as Forms-adjacent and are likewise deferred.

---

## 13. Open Owner Questions

1. **Hero/CTA insert vs assign:** confirm Hero/CTA are *inserted* per page (linked
   `componentInstance`), not *assigned* like header/footer. (Recommended: insert.)
2. **Legacy palette:** once Hero/CTA units ship, hide the legacy `hero`/`cta`
   widget tiles from the default palette (keeping schema/renderer support)? (Rec:
   yes.)
3. **Icon set:** which curated icon library/allowlist for the Icon and Social
   Links widgets? (No arbitrary SVG upload in v1.)
4. **Embed security:** confirm a strict allowlist + sandboxed iframe policy for
   Map / Generic Embed (no arbitrary script). 
5. **Card model:** should a future Card be **static-linked** (manual instances in
   a Cards/Grid) or **content-bound** (entries → cards)? This decides Archive
   Grid too.
6. **Containment depth cap:** confirm max depth (recommend 3) and fail-safe render
   behavior.
7. **Stats/Counter animation:** is animated count-up wanted (the behavior that
   justifies it as a widget), or is a static figure enough (then it's a Pattern)?

---

## 14. Recommendation

1. **Adopt the four-concept taxonomy and the §4 decision rules** as the standing
   guide for "widget vs pattern vs unit vs linked instance."
2. **Build Hero (X7I) then CTA (X7J)** as `reusable_components`-backed Design
   Units, reusing the proven header/footer mechanism — own category, canvas
   profile, restricted palette, publish/status — placed into pages as locked
   linked instances. They add **no** new containment risk.
3. **Keep legacy `hero`/`cta` widgets** for back-compat; prefer the new units on
   new pages; deprecate only later and non-destructively (§9).
4. **Expand widgets in disciplined waves** (Divider/Spacer/Icon →
   Accordion/Tabs → Video/Embed/Gallery → Stats/Social), strictly per the §7
   rule — never add a widget that is merely a grouping of primitives.
5. **Do not build Card or any nested unit until the §10 recursion/containment
   guard exists** (X7N); keep the `cards` widget as-is meanwhile.
6. **Keep Forms on a separate future track** (§12); the `form` profile stays a
   placeholder.

> **Net:** the platform's typed design-unit + single-editor foundation is ready
> to grow. Grow it by adding **Hero/CTA design units first**, a **disciplined
> widget backlog** second, and **nesting/Card only after a recursion guard** —
> with **Forms deliberately deferred** to its own system.

---

## 15. X7I — Hero implemented (first post-Header/Footer visual Design Unit)

**Date:** 2026-06-03 · **Status:** Shipped.

Hero is now the first reusable **visual** design unit (after the chrome-oriented
Header/Footer), proving the §5 recommendation in code.

- **Backing model:** `reusable_components` with `category: "hero"` — no new table,
  no migration, no schema change. Detected by
  `getReusableComponentDesignUnitKind("hero") → "hero"`.
- **Canvas/profile:** new `hero-band` canvas profile — wide-capped (1280px) and
  tall (min-height 360px), distinct from the full-width header/footer and the
  880px component canvas. Resolved through the existing
  `resolveEditorCanvasFrame` path (no hardcoding in the editor adapter); on
  tablet/mobile the device caps (768/390) win, as for every other unit.
- **Allowed widgets:** `heading`, `text`, `richText`, `image`, `button` — primitive
  composition only. The palette never includes `componentInstance` or the legacy
  monolithic `hero` widget.
- **Creation/edit/publish:** created from `/admin/design-units` via
  `POST /admin/components/create?kind=hero` (draft, default layout = one section
  composing heading + text + button + image, complete desktop/tablet/mobile, no
  raw RGL, no `componentInstance`). Opens in the same `DesignUnitVisualEditor`
  (Hero canvas label, `hero-band` frame, restricted palette, "שמור הירו" save
  label). Published explicitly via the generalized
  `POST /admin/components/[componentId]/publish` (now header/footer/**hero**); a
  publish-only inspector panel (`DesignUnitPublishPanel`) shows status + publish
  with **no assignment UI**.
- **Insertion model:** Hero is **inserted** into pages as a locked linked
  `componentInstance` (it appears in the page editor's linked-components panel
  once published, since that list returns all published components). It is **not**
  a site-layout slot and creates **no** `site_layout_assignments`. The host page
  stores only the reference; internals are sealed and edited at source.
- **Containment:** Hero is a depth-1 page insert (page → hero). Hero itself keeps
  `allowLinkedComponentInsertion: false`, so it adds **no** new recursion risk —
  consistent with §10. Card/nesting still wait for the recursion guard.
- **Legacy `hero` widget:** untouched — still registered, rendered, and valid on
  existing layouts; not hidden from the page palette. The new Hero unit and the
  legacy widget coexist (§9); migration remains future and non-destructive.
- **Deferred unchanged:** CTA (X7J), Card (X7N, post-guard), Forms (separate
  track), Template. No public renderer/schema/editor-architecture change.

---

## 16. X7J — CTA implemented (second reusable visual Design Unit)

**Date:** 2026-06-03 · **Status:** Shipped.

CTA is now the second reusable **visual** design unit after Hero, following the
same inserted-linked-unit model recommended in §5.

- **Backing model:** `reusable_components` with `category: "cta"` — no new
  table, migration, package, schema change, or DB consolidation. Detected by
  `getReusableComponentDesignUnitKind("cta") → "cta"`.
- **Canvas/profile:** new `cta-band` canvas profile — desktop max width `1120px`
  and minimum height `240px`, shorter and more compact than `hero-band`
  (`1280px` / `360px`) and distinct from `component-auto` (`880px` / `320px`).
  The editor uses the existing profile → `resolveEditorCanvasFrame` path; no CTA
  sizing is hardcoded in the adapter.
- **Allowed widgets:** `heading`, `text`, `richText`, `image`, `button`.
  Linked-component insertion is disabled inside CTA (`allowLinkedComponentInsertion:
  false`), and the palette excludes both `componentInstance` and the legacy
  monolithic `cta` widget.
- **Creation/edit/publish:** `/admin/design-units` now includes an active CTA
  create tile that calls `POST /admin/components/create?kind=cta`. Creation
  writes one draft reusable component only, with a compact default layout
  (heading + text + button; complete desktop/tablet/mobile; no raw RGL; no
  `componentInstance`). The CTA opens in the same `DesignUnitVisualEditor` with
  the `cta-band` canvas, CTA save label, category/version meta, no page-only
  controls, no linked-components panel, and no assignment panel. Publishing
  reuses `POST /admin/components/[componentId]/publish` and only flips status to
  `published`; archived CTA cannot publish.
- **Insertion model:** published CTA units appear in the existing page-editor
  linked-components panel and insert as one sealed `componentInstance` holding
  `props.componentId`. The host page stores only the reference; CTA internals are
  edited at source and are never cloned into the page layout.
- **Public interactivity:** inherited from X7I-Fix. Public `componentInstance`
  rendering does not apply pointer blocking or editor overlays, so CTA buttons
  and links render as normal clickable anchors on previews/live pages.
- **No assignment behavior:** CTA does not use `site_layout_assignments`, does
  not auto-insert anywhere, and is not global site chrome.
- **Legacy `cta` widget compatibility:** the existing schema/registry/renderer
  `cta` widget remains valid and unchanged for existing layouts and page palette
  behavior. The new CTA design unit is a reusable composition of primitives; no
  migration or destructive change was added.
- **Deferred unchanged:** Card stays deferred until the recursion/containment
  guard; Form and Template remain inactive/future; no new editor, renderer
  architecture, package, migration, or page-layout mutation.

---

## 17. X7K - Foundation widgets implemented

**Date:** 2026-06-03. **Status:** Shipped.

Divider, Spacer, and Icon are now implemented as **Widgets**, not Design Units.
They are atomic leaves with their own semantics/accessibility/security behavior;
they do not need source management, status, assignment, or linked instances.
This keeps the X7H taxonomy intact: Hero/CTA remain reusable Design Units,
while foundation elements expand the primitive palette.

**Divider / Separator**
- Widget type: `divider`.
- Props: `orientation`, `thickness`, line `style`, `tone`, optional `label`, and
  `decorative`.
- Public rendering: decorative horizontal dividers without labels use semantic
  `<hr>`; labelled or non-decorative dividers render a bounded separator group.
- Safety: no arbitrary colors; tones map to theme CSS variables only.

**Spacer**
- Widget type: `spacer`.
- Props: `size` only (`xs`, `sm`, `md`, `lg`, `xl`, `2xl`).
- Public rendering: neutral non-focusable block with fixed token height.
- Editor behavior: visible editor-only placeholder/stripe so the empty spacer
  remains selectable; the placeholder is not emitted publicly.

**Icon**
- Widget type: `icon`.
- Props: `icon`, `size`, `tone`, `decorative`, and optional accessible `label`.
- Security: icons come only from a local curated allowlist
  (`arrowRight`, `arrowLeft`, `check`, `plus`, `externalLink`, `mail`, `phone`,
  `mapPin`, `play`, `star`, `heart`, `users`, `lightbulb`, `bookOpen`, `image`,
  `calendar`). No arbitrary SVG input, SVG upload, raw HTML, external package,
  remote import, or user-provided path data.
- Accessibility: decorative icons are `aria-hidden`; non-decorative icons render
  `role="img"` with an explicit label or localized fallback.

**Profile allowlists**
- Page: Divider / Spacer / Icon via the standard palette.
- Component: Divider / Spacer / Icon via the standard palette.
- Hero: Spacer and Icon; Divider excluded to keep Hero composition tight.
- CTA: Spacer and Icon; Divider excluded because CTA is a compact action band.
- Header: Icon only; Divider/Spacer excluded to avoid layout chrome drift.
- Footer: Divider / Spacer / Icon.
- Form and Template remain inactive. `componentInstance` remains excluded from
  all profile palettes; non-page contexts still keep linked insertion disabled.

**Unchanged / deferred**
- No Design Unit kind was added.
- Card remains deferred until the recursion/containment guard.
- Forms remain a separate future Form System.
- Accordion/Tabs, Video/Embed/Gallery, and Social Links are still future widget
  waves.
- Legacy `hero` and `cta` widgets remain registered, valid, and rendered.
- No packages, migrations, tables, schema architecture change, or public
  renderer architecture change.

---

## 18. X7K-Fix — Spacer sizing UX + real icon library picker

**Date:** 2026-06-03. **Status:** Shipped. Targeted UX/correctness fix to the
two X7K foundation widgets, on owner feedback. No new widgets, design-unit
kinds, Forms, Card, assignment, public-renderer-architecture, or canonical
placement change.

**Spacer — frame-size-driven (was token-size-driven)**
- Root issue: the Spacer had a token `size` prop (`xs…2xl`) whose label/value
  was shown inside the spacer frame, which did **not** match the actual RGL
  frame size — confusing and misleading.
- Fix: the Spacer size selector is removed from the inspector. The Spacer's
  vertical space is now determined by the widget's grid frame (rowSpan), which
  the author resizes directly in the visual editor. The inspector only explains
  this.
- Public renderer: `SpacerWidget` renders a neutral, non-focusable, `aria-hidden`
  block that fills its grid cell (`h-full`); the cell receives a rowSpan-derived
  `minHeight` (`rowSpan × SPACER_PUBLIC_ROW_HEIGHT_PX`, 56px/row) in
  `SectionRenderer` and the nested `ComponentSectionRenderer`. No pixel height is
  stored in props, and the public path stays RGL-free.
- Editor: the editor-only spacer placeholder/stripe shows only a neutral
  "Spacer" label — no size token and no pixel value.
- Backward compatibility: `SpacerWidgetProps.size` is retained as a deprecated,
  ignored field so previously-saved spacers do not crash; it does not influence
  the rendered height (proven in QA with a legacy `size: "2xl"` spacer). No
  migration. Spacer never uses margin.

**Icon — one real icon library with a visual picker (was hand-made local paths)**
- Root issue: the Icon widget used a hand-made local SVG path allowlist
  (`ICON_PATHS`) and the inspector showed icon choices as **words** in a select.
- Fix: introduced one installed icon library, **`lucide-react`** (the only
  package added). A new `src/lib/grid-cms/icon-registry.ts` is the single library
  boundary, mapping each curated, allowlisted icon id to an imported lucide
  component (+ category). The hand-made `ICON_PATHS` allowlist was removed.
- Curated subset (24 ids): arrowRight, arrowLeft, check, plus, externalLink,
  mail, phone, mapPin, play, star, heart, users, lightbulb, bookOpen, image,
  calendar, home, menu, search, chevronDown, chevronUp, chevronRight,
  chevronLeft, globe. Brand icons (instagram/facebook/youtube/linkedin) are
  **omitted** — they are not available in the installed lucide-react version, and
  importing a second library is forbidden.
- Inspector: the word-only `<select>` is replaced by a visual icon-button grid
  (RTL, selected state via `aria-pressed`, per-button `title`/`aria-label`) with
  a search/filter input that matches localized label or id. Size, tone,
  decorative checkbox, and accessible-label input remain.
- Public renderer: renders the selected lucide component using `currentColor`;
  tone maps to the existing theme CSS variables; size stays allowlisted;
  decorative → `aria-hidden`, non-decorative → `role="img"` + accessible label.
- Security: icon ids come only from the curated allowlist; invalid/unknown ids
  fall back safely to a default icon (`star`). No raw SVG input, no SVG upload,
  no arbitrary HTML, no second icon library, no remote/runtime icon fetching.
  Backward-compatible: a saved id present in the registry renders; otherwise it
  falls back. No DB migration.

**Validation / QA**
- `next typegen` ✓, `tsc --noEmit` ✓ (0 errors), `npm run build` ✓, all 40
  assertion suites ✓ (foundation-widget assertions rewritten for the new
  behavior; editor-utils spacer rowSpan default updated to 2).
  Hebrew/RGL-boundary/RGL-full scans clean; package diff = only `lucide-react`;
  migration diff empty.
- Programmatic QA created a scratch page with a frame-driven Spacer (legacy
  `size:"2xl"` ignored), a non-decorative icon, and an invalid icon id; verified
  spacer min-height follows rowSpan (168px for rowSpan 3), no editor label / size
  text / 128px token height, real lucide SVGs with `currentColor` + a11y, safe
  fallback for the invalid id, and no RGL/editor/runtime markers. Real page
  section counts (5/6/5/4), real previews (HTTP 200), and assignment count were
  unchanged; scratch row cleaned up. Authenticated browser QA was unavailable
  (admin routes 307 → `/admin/login`), so the editor UI was verified by
  source-level assertions + programmatic QA.

**Package change:** added `lucide-react` (one package; the approved icon
library). No migrations.

---

## 19. X7L-B — Tabs implemented as the first Container Widget

**Date:** 2026-06-03. **Status:** Shipped.

Tabs is implemented as a **Container Widget**, not a leaf widget: one host
`WidgetInstance` (`type: "tabs"`) whose `props.panels[]` each hold a nested
canonical layout (`sections: GridSection[]`, one section per panel in MVP).
Full architecture + implementation notes live in
[nested-container-widgets-plan.md](nested-container-widgets-plan.md) §18.

- **Public renderer is RGL-free:** an accessible ARIA tabs interface
  (`TabsWidget` server + `TabsClient` island) renders each panel's nested
  sections through the existing `SectionRenderer`. All panels are SSR'd
  (progressive enhancement); keyboard nav (Arrow/Home/End) is RTL-aware.
- **Editor:** Tabs is one outer RGL widget with a read-only host preview; a
  focused nested-panel mode (single active RGL canvas, `Page → Tabs → panel`
  breadcrumb) edits each panel via the same `GridVisualSectionEditor`.
- **Restricted nested palette:** heading, text, richText, image, button,
  divider, spacer, icon. `componentInstance`, nested containers (tabs/accordion),
  `dynamicField`, and legacy `hero`/`cta` are disallowed inside panels —
  recursion stays bounded with no containment guard needed.
- **Accordion remains next (X7L-C)**, reusing the same nested-panel helpers with
  a native `<details>` public renderer. **Card / Cards-Grid** and nested linked
  components stay deferred to the **X7N** recursion/containment guard.
- **Forms** remain a separate, deferred track.
- No packages, migrations, new design-unit kinds, schema-architecture, or
  public-renderer-architecture changes; legacy widgets and Header/Footer/Hero/CTA
  behavior unchanged.

---

## 20. X7L-C — Accordion implemented as the second Container Widget

**Date:** 2026-06-04. **Status:** Shipped.

Accordion is the second **Container Widget** (`type: "accordion"`), reusing the
X7L-B infrastructure. `AccordionWidgetProps` reuses `ContainerPanel` via
`AccordionPanel` (adds optional `initiallyOpen`) and a `behavior`
(`"multiple"` default / `"single"`). Full notes in
[nested-container-widgets-plan.md](nested-container-widgets-plan.md) §19.

- **Public renderer is RGL-free and JS-free:** native `<details>`/`<summary>` per
  panel (nested sections via the existing `SectionRenderer`); `initiallyOpen` →
  `open`; `behavior: "single"` uses native `details name` grouping with graceful
  degradation. No client island, no packages.
- **Editor:** Accordion is one outer RGL widget with a read-only host preview; the
  focused nested-panel editing mode and selection model from Tabs were
  generalized to serve both container types. Inspector adds a behavior select and
  per-panel "initially open" toggle.
- **Restricted nested palette + recursion boundary** identical to Tabs:
  `componentInstance`, nested containers (tabs/accordion), `dynamicField`, and
  legacy `hero`/`cta` are disallowed inside panels — no containment guard needed.
- **Tabs already implemented (X7L-B)** and unchanged. **Card / Cards-Grid** and
  nested linked components stay deferred to the **X7N** recursion/containment
  guard; **Forms** remain a separate deferred track.
- No packages, migrations, new design-unit kinds, schema-architecture, or
  public-renderer-architecture changes; Header/Footer/Hero/CTA behavior and legacy
  widgets unchanged.

---

## X7L-D — Container Widgets stabilized (QA & polish)

**Date:** 2026-06-04. **Status:** Shipped.

Tabs and Accordion completed a focused QA/polish pass and are now considered
**stable enough to serve as the shared foundation** for future composite widgets
(Slider / Modal / Cards-Grid, etc.). Highlights (full notes:
[nested-container-widgets-plan.md](nested-container-widgets-plan.md) §20):

- **Section-pattern insert is now container-safe:** `cloneSectionsForPatternInsert`
  deep-clones container widgets via `deepCloneContainerWidgetProps`, regenerating
  every nested id and re-normalizing the nested model (drops disallowed types,
  strips raw RGL). Inserting the same pattern twice can no longer create duplicate
  nested ids.
- **Accordion `single`-open verified safe across multiple instances** (distinct
  native `details name` groups; zero-JS).
- **Type-soundness:** `Partial<AccordionWidgetProps>` added to `WidgetPartialProps`.
- 42 assertion suites green; no packages/migrations/assignment/schema changes.
- **Card / Cards-Grid still deferred to X7N**; the next widget wave
  (Video / Embed / Gallery) can proceed independently of that guard.

---

## X7M-A - Video / YouTube-Vimeo Embed media widgets MVP

**Date:** 2026-06-04. **Status:** Shipped.

Video and Embed are implemented as the first **Media Widgets** wave. They are
leaf widgets, not Design Units and not Container Widgets.

**Video**
- Widget type: `video`.
- Props: `mediaAssetId`, `src`, `posterMediaAssetId`, `posterUrl`, `title`,
  `controls`, `autoplay`, `muted`, `loop`, `playsInline`, and `aspectRatio`.
- `mediaAssetId` and `posterMediaAssetId` are preferred over raw URLs. Raw video
  URLs are accepted only when they are `http:`, `https:`, or safe same-origin
  relative paths. Invalid URL schemes render a placeholder and are not emitted.
- Public rendering uses semantic `<video>` with safe source/poster values.
  Autoplay normalization forces muted playback. The editor uses a non-playing
  preview so playback controls do not interfere with grid selection.
- Media asset integration reuses the existing media picker and resolver. The
  current public `/media/[assetId]` route is image-only, so this phase does not
  invent video streaming; resolved video assets use existing asset URLs when
  available, and poster image assets reuse the existing image delivery path.

**Embed**
- Widget type: `embed`.
- MVP providers: YouTube and Vimeo only.
- `parseEmbedUrl` supports YouTube watch, youtu.be, embed, shorts URLs, plus
  Vimeo numeric and `player.vimeo.com/video/{id}` URLs.
- `buildEmbedSrc` constructs iframe URLs only from an allowlisted provider and a
  sanitized video ID. It never returns a raw user URL. YouTube privacy-enhanced
  mode uses `www.youtube-nocookie.com`.
- No arbitrary iframe URLs, raw iframe HTML, arbitrary script embeds, or remote
  JavaScript snippets are supported. Unsupported or malformed URLs render a safe
  placeholder.

**Profile choices**
- `page`: allows `video` and `embed`.
- `component`: allows `video` and `embed`.
- `hero`, `cta`, `header`, `footer`: exclude both for this MVP.
- Nested Tabs/Accordion panels remain unchanged and exclude both media widgets.
  This keeps X7M-A outside the X7N recursion/containment guard scope.

**Explicitly deferred**
- Gallery remains next/deferred.
- Carousel/Slider/Lightbox remain deferred.
- Card/Cards-Grid and nested linked components remain gated on X7N.
- Forms remain a separate future system.
- No new packages, migrations, media subsystem, design-unit kind, or public
  renderer architecture change was introduced.

---

## X7M-B — Gallery media widget MVP

**Date:** 2026-06-04. **Status:** Shipped.

Gallery is the third media widget (`type: "gallery"`) — a **leaf** media widget,
not a Design Unit and not a Container Widget. It holds a flat list of image
media-asset references and renders a responsive image grid (or a simple
horizontal strip). MVP scope is intentionally narrow:

- **Image grid only.** No lightbox, no carousel/slider, no JS-masonry, no
  animation. The public renderer is RGL-free, SSR-safe, and requires **zero
  client JS** (plain `<img>` in a CSS grid).
- **Model** (`GalleryWidgetProps`): `items: GalleryItem[]` (each `{ id,
  mediaAssetId?, alt?, caption? }`), plus `layout` (`grid` default / `strip`),
  `columns` (2/3/4, default 3), `gap` (none/sm/md/lg, default md), `aspectRatio`
  (1:1 / 4:3 default / 3:2 / 16:9 / auto), `showCaptions` (default false).
  Normalization repairs/uniquifies item ids, drops invalid `mediaAssetId`s to
  null, caps alt/caption length, clamps to `MAX_GALLERY_ITEMS` (36), and falls
  back all display options. No raw RGL keys are ever stored.
- **Media integration** reuses the existing system: the single-select
  `MediaAssetPickerModal` (`kind="image"`, add-one-at-a-time), per-item alt +
  caption, remove, up/down reorder, clear-all. The public renderer resolves item
  `mediaAssetId`s through the existing media map to same-origin `/media/<id>`
  URLs (same path as Image/Cards); unresolved items show a safe placeholder and
  never crash. `collectMediaAssetIds` now collects `gallery.items[].mediaAssetId`.
- **Editor** renders Gallery through the existing `WidgetRenderer` fallback
  (like Image/Cards) using admin thumbnail proxies; no dedicated editor preview
  and no new editor surface. Empty galleries show a placeholder.
- **Profiles:** `page` + `component` allow Gallery automatically (standard
  palette = registry minus `componentInstance`). `hero`/`cta`/`header`/`footer`
  use explicit allowlists and exclude it. **Nested Tabs/Accordion panels remain
  unchanged and exclude Gallery** — Gallery does not expand nested-panel surface
  area in this phase, keeping it outside the X7N guard scope.
- **Duplication/patterns:** duplicating a Gallery (and inserting it via a section
  pattern) regenerates all item ids while preserving `mediaAssetId`/alt/caption/
  options; media assets themselves are never duplicated. Tabs/Accordion deep
  clone behavior is unchanged.

**Explicitly deferred / unchanged:** Carousel/Slider/Lightbox; JS masonry;
Card/Cards-Grid + nested linked components (gated on **X7N**); Forms. No new
packages, migrations, design-unit kinds, schema/public-renderer-architecture, or
assignment changes; Header/Footer/Hero/CTA, Video/Embed, and Tabs/Accordion
behavior unchanged.

---

## X7N-A — Recursion / Containment Guard Foundation

**Date:** 2026-06-04. **Status:** Shipped (pure policy foundation).

The recursion/containment guard now **exists** as a pure, tested policy layer
(`src/lib/grid-cms/containment-policy.ts`) — full notes in
[nested-container-widgets-plan.md](nested-container-widgets-plan.md) §22.

- **What it provides:** widget-type classification (container/linked/recursive),
  a conservative default policy, `canInsertWidgetInContext` /
  `canInsertComponentInstance`, self-reference + cycle + depth detection over a
  `ComponentReferenceGraph`, and deterministic layout graph extraction. It is the
  single source of truth for the nested-panel allowlist (consumed by
  `container-widgets.ts`).
- **Conservative defaults (unchanged behavior):** componentInstance only at page
  top-level; nested panels accept leaf widgets only; linked-chain depth cap 3;
  cycles + malformed input fail closed.
- **Card/Cards-Grid still NOT implemented** (no UI, no container model yet).
- **Nested linked components still NOT enabled** by default (policy can express
  the relaxation, but it stays disabled).
- **Next possible phases:** **X7N-B** could build the Card/Cards-Grid container
  model on top of this policy; a later phase could enable controlled
  `componentInstance` inside selected nested contexts (page-scoped, depth/cycle
  validated) and/or richer nested-panel palettes — each gated by the policy.

---

## X7N-C - CardsGrid local Container Widget MVP

**Date:** 2026-06-05. **Status:** Shipped.

The first Card/CardsGrid implementation is the conservative local path selected
in X7N-B: `cardsGrid` is a **Container Widget**, not a Design Unit. It is
separate from the legacy flat `cards` widget and stores local
`cards[].sections[]` in widget props. The public renderer is an RGL-free,
zero-JS CSS grid that renders each card's nested section(s) through
`SectionRenderer`.

CardsGrid reuses the focused nested editor model from Tabs/Accordion: one editor
shell, shared `EditorLeftSidebar`, shared `EditorRightInspector`, and one active
RGL canvas at a time. The nested palette remains the same conservative leaf
allowlist (heading, text, richText, image, button, divider, spacer, icon).

**Still deferred:** linked Card Design Unit (`reusable_components.category =
"card"`), nested `componentInstance` inside CardsGrid, linked Card insertion,
Forms, data tables, migrations, and any legacy `cards` migration. Legacy `cards`
remains registered, rendered, valid, and useful as a simpler flat widget.

---

## X7N-D - Card source Design Unit activated

**Date:** 2026-06-05. **Status:** Shipped source-only activation.

`cardsGrid` local exists and remains the production card-grid authoring surface.
The reusable **Card** Design Unit is now active only as a source unit:
`reusable_components.category = "card"`, `kind: "card"`, `canvas: "card-tile"`,
and a restricted primitive palette (heading/text/richText/image/button/divider/
spacer/icon). Card uses the same component editor shell, not a separate editor.

The `card-tile` canvas is narrow/capped (420px desktop, 260px suggested minimum
height) through `resolveEditorCanvasFrame`; tablet/mobile keep the existing
device caps. The default Card source layout is a compact primitive composition
(icon, heading, text, button) with complete desktop/tablet/mobile placements and
no raw RGL, no `componentInstance`, no CardsGrid, no containers, no legacy
`cards`, no dynamic fields, and no Forms.

The critical insertion decision is explicit: Card does **not** appear in the
page linked-components panel in this phase. `/admin/components/list` uses a
page-linked category allowlist (`general`, `hero`, `cta`), so Card is hidden
there while Hero/CTA/general remain insertable and Header/Footer remain
assignment-only. CardsGrid nested insertion remains unchanged and leaf-only, so
linked Card insertion into CardsGrid is still gated to a later graph-validation
phase.

No packages, migrations, tables, site-layout assignment changes, page mutations,
Header/Footer/Hero/CTA behavior changes, or legacy `cards` migration were added.

## X7N-E status update — Card now linkable into CardsGrid

Card is **active as a source** and may now be **linked into a CardsGrid card
slot** under graph validation. A CardsGrid card carries
`mode: "local" | "linkedCard"`; a `linkedCard` slot references a published,
non-archived `category: "card"` component by `componentId`. Insertion is gated by
a pure reusable-component reference graph (cycle + linked-depth cap 3) and an
authoritative server save/publish boundary that also checks category, status,
archived, and that Card sources contain no `componentInstance`/`cardsGrid`.

Generic nested linked components remain **disabled**: this is the only nested
linked-component edge in the platform. Card is still hidden from the page
linked-components panel and from Tabs/Accordion nested palettes; Header/Footer
remain assignment-only. No packages, migrations, tables, or site-layout changes
were added.

## X7N-F status update — CardsGrid linked Card usable and polished

CardsGrid linked Card is now **usable end-to-end and polished**: a newly-picked
linked Card source resolves immediately into the live editor preview (card-gated
`/admin/components/card-preview-source/[componentId]` resolver), the inspector
shows a linked badge / status / sealed + unresolved hints, and equal-height /
empty-slot rendering is clean and zero-JS. Generic nested linked components remain
**disabled** (CardsGrid → Card is still the only nested linked edge); Forms and
content-driven archive/list cards remain **deferred**; legacy `cards` is preserved
and unmigrated (a converter is planning-only). No packages, migrations, tables, or
site-layout changes were added.

---

## X7N-G status update — CardsGrid is Card-source-only; editor preview parity fixed

The CardsGrid model is simplified toward **Card sources only**. Two editor bugs
are fixed: the **editor host preview now renders through the same public
`CardsGridWidget`** (it previously used a bespoke preview with no
`reusableComponents` and no `linkedCard` branch, so linked Cards showed blank in
the editor and the layout diverged from public). The inspector no longer offers
Local vs Linked as equal modes — **Card-source selection is the primary path**,
and new cards default to an unresolved linked (source-selection) slot. Existing
`mode: "local"` cards remain fully **backward-compatible** (normalize, render,
edit) behind a transitional "legacy local" note; the storage schema is unchanged
and nothing is auto-migrated. **Deferred:** "create a new Card source from inside
CardsGrid" (Part F) and "convert a legacy local card to a Card source" (Part G) —
both need new routes/flow and are the next phase. CardsGrid → Card remains the
only nested linked edge; generic nested `componentInstance`, Forms, and
content-driven cards stay disabled. No packages, migrations, tables, or
site-layout changes.

---

## X7N-H status update — inline Card-source creation + legacy-local conversion

The deferred Part F and Part G shipped. A new protected route
`POST /admin/components/create-card-source` (forces `category: "card"`, site fixed
server-side, fail-closed Card-source structural check, **create-and-publish**,
returns only `{ componentId, name }`) backs two inspector actions: **create a new
Card source** for an empty CardsGrid slot, and **create a Card source from a legacy
local card's content** (non-destructive — the slot is switched and local sections
cleared only after the source exists; failure leaves the card unchanged). The pure
helper `linkCardsGridCardToSource` performs the slot link for both. CardsGrid →
Card stays the only nested linked edge; generic nested `componentInstance`, Card in
Tabs/Accordion, Card in the page linked-components panel, and Card sources
containing `componentInstance`/`cardsGrid` remain disabled. Legacy `cards` widget
untouched; no auto-conversion, no page migration, no packages/tables/migrations/
site-layout changes.

---

## X7O-A status update — Social Links + Stats leaf widgets

Two simple modern marketing widgets shipped as **leaf widgets** (NOT Design Units,
NOT Container Widgets; no nested layouts, no raw RGL):

- **`socialLinks`** — a curated row/column/grid of social/contact links. Platforms
  come from a fixed allowlist (`website, email, phone, whatsapp, instagram,
  facebook, youtube, tiktok, linkedin, github`); each maps to a generic lucide icon
  (this lucide build has no brand icons and no second package was added — identity
  is reinforced by the text label). hrefs are sanitised per platform
  (`sanitizeSocialHref`): http/https for website+brand, `mailto:` for email, `tel:`
  for phone, and `wa.me` / `api.whatsapp.com` only for whatsapp. Unsafe schemes
  (`javascript:`, `data:`, …) and unknown platforms are rejected — an unsafe link
  renders as a **non-clickable placeholder span**, never an `<a>`. Max 12 links.
- **`stats`** — a small responsive grid of static stat items (prefix/value/suffix +
  label + description). Columns 2–4, align, and style (plain/cards/strip). **Zero
  client JS**: values render as text via SSR; the `animate` flag is persisted for
  forward-compat but intentionally ignored by the renderer so content is always
  visible without JavaScript. Max 8 items.

**Profiles:** page + component allow both; **footer** allows `socialLinks` (excludes
`stats`); header / hero / cta / card exclude both; nested Tabs/Accordion/CardsGrid
palettes are unchanged. **No** Forms, Content Engine, Entry List/Archive, new Design
Unit kinds, generic nested `componentInstance`, packages, migrations, or
`site_layout_assignments` changes. CardsGrid/Card and legacy `cards` behavior are
untouched. Validation: typegen/tsc/build ✓, 52 assertion suites ✓ (new
`social-links` + `stats-widgets` suites), Hebrew/RGL/package/migration scans clean,
programmatic QA (`tmp/x7oa-qa.ts`) green.

---

## X7O-B status update — Logo Strip + Testimonial leaf widgets

Two more simple marketing widgets shipped as **leaf widgets** (NOT Design Units,
NOT Container Widgets; no nested layouts, no raw RGL, zero client JS):

- **`logoStrip`** — a row or small grid of partner/supporter/press logos. Each logo
  prefers a `mediaAssetId` (resolved through the existing media map), else a **safe
  http/https** `imageUrl`; an optional per-logo `href` is **safe http/https only**.
  Unsafe schemes (`javascript:`, `data:`, …) are dropped; a missing image renders a
  safe text placeholder using the name. Options: layout (row/grid), columns 3–6,
  logoSize (sm/md/lg), grayscale, showNames, align. No carousel/marquee/auto-scroll,
  no SVG upload. Max 24 logos. Defaults: row, 4 columns, md, center.
- **`testimonial`** — a single static quote block (NOT a carousel, NOT a list).
  Renders semantic `<figure>/<blockquote>/<figcaption>`. Optional avatar prefers
  `mediaAssetId`, else a safe http/https `imageUrl`. Variant quote/card/spotlight
  (default card), align (default center), `showQuoteMark` (default true). No rating
  schema, no Content Engine binding. A missing quote renders nothing.

**Media traversal** now also collects `logoStrip.items[].mediaAssetId` and
`testimonial.mediaAssetId`. **Profiles:** page + component allow both; footer /
header / hero / cta / card **exclude both**; nested Tabs/Accordion/CardsGrid
palettes unchanged. **No** Forms, Content Engine, Entry List/Archive, new Design
Unit kinds, generic nested `componentInstance`, packages, migrations, or
`site_layout_assignments` changes. CardsGrid/Card, legacy `cards`, socialLinks and
stats are untouched. Validation: typegen/tsc/build ✓, 54 assertion suites ✓ (new
`logo-strip` + `testimonial` suites), Hebrew/RGL/package/migration scans clean,
programmatic QA (`tmp/x7ob-qa.ts`) green (real media asset resolved; unsafe URL
dropped to placeholder).

---

## X7O-C status update — Feature List + FAQ leaf/structured widgets

Two more simple widgets shipped as **leaf/structured widgets** (NOT Design Units,
NOT Container Widgets; no nested layouts, no raw RGL, zero client JS):

- **`featureList`** — a semantic `<ul>` list or grid of benefit/principle items
  (marker + title + optional text). Markers come from a fixed set: a **curated
  icon** (allowlist only — unknown ids drop to undefined), a **number** badge, a
  **check** icon, or **none**. No media, no nested widgets, no raw HTML, no
  arbitrary SVG. Options: layout (list/grid), columns 1–3, iconStyle, align. Max
  12 items. Defaults: grid, 3 columns, iconStyle `check`, align start.
- **`faq`** — a simple FAQ block storing structured question/answer items directly
  in props, rendered with native `<details>/<summary>` (accessible, keyboard-
  friendly, zero JS). **This is NOT the Accordion Container Widget**: it has no
  nested layouts/sections, no rich nested widgets, and does not import
  `SectionRenderer`. Answers are plain text with line breaks preserved
  (`whitespace-pre-line`); no raw HTML and no schema.org markup. `behavior:
  "single"` uses the native `details name` one-open grouping; `initiallyOpen` →
  the `open` attribute; all Q/A are SSR-visible. Options: behavior multiple/single,
  style plain/cards. Max 12 items. Defaults: multiple, cards.

**No media traversal change** (neither widget references media). **Profiles:** page
+ component allow both; footer / header / hero / cta / card **exclude both**; nested
Tabs/Accordion/CardsGrid palettes unchanged. **No** Forms, Content Engine, Entry
List/Archive, new Design Unit kinds, generic nested `componentInstance`, packages,
migrations, or `site_layout_assignments` changes. CardsGrid/Card, legacy `cards`,
the Accordion Container Widget, socialLinks, stats, logoStrip and testimonial are
untouched. Validation: typegen/tsc/build ✓, 56 assertion suites ✓ (new
`feature-list` + `faq` suites), Hebrew/RGL/package/migration scans clean,
programmatic QA (`tmp/x7oc-qa.ts`) green (featureList icons render; faq native
details/summary with initiallyOpen open; counts/assignments unchanged).

---

## X7O-D status update — Timeline + Map leaf widgets

Two more widgets shipped as **leaf/structured widgets** (NOT Design Units, NOT
Container Widgets; no nested layouts, no raw RGL, zero client JS):

- **`timeline`** — a semantic ordered list (`<ol>`) of steps/milestones (marker +
  optional meta + title + optional text). Markers: number badge, dot, or a curated
  allowlist icon (unknown ids dropped). No media, no nested widgets, no raw HTML.
  Options: layout vertical/horizontal, markerStyle, align. Max 12 items. Defaults:
  vertical, number marker, align start.
- **`map`** — a safe embedded map `<iframe>`. **Strict allowlist iframe only**: the
  `src` is produced solely by `sanitizeMapEmbedUrl`, which fails closed and accepts
  only https URLs to approved hosts/paths — Google (`google.com/maps/embed`,
  `maps.google.com/maps`) and OpenStreetMap (`openstreetmap.org/export/embed.html`).
  Raw `<iframe>` markup and `javascript:`/`data:`/`vbscript:`/`file:`/`blob:`/non-
  https/unknown-host URLs are all rejected → a safe placeholder renders instead of
  an iframe. The iframe is hardened with a narrow `sandbox` (allow-scripts
  allow-same-origin allow-popups — a no-token sandbox blanks provider maps),
  `referrerPolicy="strict-origin-when-cross-origin"`, `loading="lazy"`, and a
  meaningful `title`. No scripts, no SDK, no packages.

**No media traversal change** (neither widget references media). **Profiles:** page
+ component allow both; footer / header / hero / cta / card **exclude both**; nested
Tabs/Accordion/CardsGrid palettes unchanged. **No** Forms, Content Engine, Entry
List/Archive, new Design Unit kinds, generic nested `componentInstance`, packages,
migrations, or `site_layout_assignments` changes. CardsGrid/Card, legacy `cards`,
and all prior X7O widgets are untouched. Validation: typegen/tsc/build ✓, 58
assertion suites ✓ (new `timeline` + `map` suites), Hebrew/RGL/package/migration
scans clean, programmatic QA (`tmp/x7od-qa.ts`) green (valid map → allowlisted
iframe; unsafe URL → placeholder, no `javascript:`; counts/assignments unchanged).

---

## X7O-E status update - Table + Badge leaf widgets

Two more widgets shipped as simple **leaf/structured widgets** (NOT Design Units,
NOT Container Widgets; no nested layouts, no raw RGL, zero client JS):

- **`table`** - a static semantic text table for small structured datasets. It
  supports a caption, headers, rows, style (`plain` / `striped` / `bordered`),
  density, alignment, and optional first-column row headers (`<th scope="row">`).
  It is text-only: no rich text, raw HTML, markdown, sorting, filtering, search,
  merged cells, formulas, CSV/import/export, or scripts. Helpers cap to 6 columns
  and 20 rows, repair malformed row/cell counts, normalize strings/options, and
  regenerate header/row/cell ids on duplicate and pattern insert.
- **`badge`** - a token-based plain-text label/pill for short statuses and tags.
  It supports only allowlisted variants (`solid` / `soft` / `outline`), tones
  (`default` / `brand` / `success` / `warning` / `danger` / `muted`), and sizes
  (`sm` / `md` / `lg`). Empty text renders nothing; text is capped. No icons,
  links, arbitrary colors, raw HTML, SVG, or scripts.

**No media traversal change** (neither widget references media). **Profiles:** page
and component allow both; footer and card allow `badge` only; header / hero / cta
exclude both; nested Tabs/Accordion/CardsGrid palettes unchanged. **No** Forms,
Content Engine, Entry List/Archive, pricing/commerce, Card/CardsGrid behavior,
packages, migrations, raw RGL persistence, or `site_layout_assignments` changes.
Validation: typegen/tsc/build passed; 59 assertion suites passed (new
`table-badge.assertions.ts`); Hebrew/RGL/migration scans clean; package diff still
only shows the pre-existing `lucide-react` change. Programmatic QA
(`tmp/x7oe-qa.ts`) and HTTP preview QA (`tmp/x7oe-http-qa.ts`) passed: scratch
table/badge rendered safely, raw HTML was escaped, existing previews returned
HTTP 200, real page counts stayed 5/6/5/4, `site_layout_assignments` stayed 12,
and scratch rows were cleaned up. Authenticated browser editor QA was unavailable:
the in-app browser redirected to `/admin/login`.

---

## X7O-F status update - List + Anchor Menu leaf widgets

Two more simple **leaf/structured widgets** shipped (NOT Design Units, NOT
Container Widgets; no nested layouts, no raw RGL, zero client JS):

- **`list`** - a semantic plain-text list rendered as `<ul>` or `<ol>`.
  Supported kinds are unordered, ordered, and check. Options are density
  (`compact` / `normal` / `spacious`) and allowlisted marker tone
  (`default` / `brand` / `success` / `warning` / `muted`). It is text-only:
  no rich text, raw HTML, markdown, links, icons, nested widgets, scripts, media,
  or custom marker markup. Helpers cap items at 20, cap strings, normalize
  options, repair ids, and regenerate item ids on duplicate and pattern insert.
- **`anchorMenu`** - a manual same-page anchor navigation widget rendered as a
  semantic `<nav>`. Items store `anchorId` values normalized like section
  anchors and without a leading `#`; public links are emitted only as
  `href="#id"`. Empty labels/anchors are skipped. It has no automatic heading
  scan/TOC behavior, no external URLs, no raw HTML, and no scripts. Options are
  optional title, vertical/horizontal layout, and plain/pills/boxed style.
  Helpers cap items at 12 and regenerate item ids on duplicate/pattern insert.

**No media traversal change** (neither widget references media). **Profiles:**
page and component allow both; footer and Card allow `list` only; header / hero /
cta exclude both; nested Tabs/Accordion/CardsGrid palettes unchanged and exclude
both. **No** Forms, Content Engine, Entry List/Archive, auto TOC, Card/CardsGrid
behavior, packages, migrations, raw RGL persistence, or
`site_layout_assignments` changes. Validation: typegen/tsc/build passed; all
assertion suites passed including new `list-anchor-menu.assertions.ts`; source
Hebrew scan clean outside `he.ts`; public renderer RGL scan clean; package diff
still only shows the pre-existing `lucide-react` change. Programmatic QA
(`tmp/x7of-qa.ts`) and HTTP preview QA (`tmp/x7of-http-qa.ts`) passed: scratch
list/anchorMenu rendered safely, internal anchors emitted, raw HTML escaped,
existing previews returned HTTP 200, real page counts stayed 5/6/5/4,
`site_layout_assignments` stayed 12, and scratch rows were cleaned up. In-app
browser QA confirmed `/preview/home-draft` loads with no public RGL markers;
authenticated editor QA was unavailable because admin redirects to `/admin/login`.

---

## X7O-G status update - Widget Palette Organization and Discoverability

Visual editor widget palette UX has been improved to organize the growing set of 31 widgets without adding any new widgets, modifying schemas/props, or changing renderer behavior.

- **Category Grouping**: Widgets are grouped into six logical categories defined in `src/components/admin/pages/visual-editor/shell/EditorLeftSidebar.tsx`:
  - **בסיס (Base)**: heading, text, richText, button, image, divider, spacer, icon, badge, dynamicField.
  - **מבנה ותוכן (Structure)**: list, table, featureList, timeline, faq, anchorMenu, nav.
  - **מדיה והטמעות (Media)**: video, embed, gallery, map.
  - **שיווק ואמון (Marketing)**: stats, socialLinks, logoStrip, testimonial.
  - **אינטראקטיבי / אזורי תוכן (Interactive)**: tabs, accordion, cardsGrid.
  - **מורשת / פשוטים (Legacy)**: cards, hero, cta.
- **Profile Safety**: Grouping respects active profile filters; empty categories are hidden. `componentInstance` is excluded from standard groups (rendered only in its specific linked components panel).
- **Search Capabilities**: Palette search matches label, description, keywords/synonyms, and widget type ID.
- **Legacy Clarity**: Legacy widgets (`cards`, `hero`, `cta`) are subtly styled, tagged with a "ישן" badge, and display detailed deprecation hints.
- **Localization**: Group names, descriptions, keywords, tooltips, and hints are fully localized inside `src/lib/i18n/he.ts` with zero raw Hebrew in TS/TSX source code.

**Validation**: Next.js production build succeeded; all assertion suites passed including the new `palette-discoverability.assertions.ts` verifying label/description presence, keyword search matches, legacy hints, profile filters, clean Hebrew scans, and RGL boundary scans.

---

## X7O-G-Fix status update - Compact Widget Palette

The X7O-G palette grouping and search model is preserved, but the visible tile UX
has been compacted. Widget tiles now show icon + short label, with no full
description paragraph rendered inside each tile. Descriptions and keywords remain
available for search, and descriptions/legacy guidance are available via the tile
`title`.

Group headers remain and empty groups stay hidden, but headers now show only the
group title plus count. Legacy widgets (`cards`, `hero`, `cta`) remain visible
when allowed by the active profile, keep subtle legacy styling, and carry a small
legacy badge; long legacy hints are no longer large tile text.

No widgets, widget schemas, widget props, public renderers, saved data,
CardsGrid/Card behavior, packages, migrations, Forms, Content Engine, RGL
boundaries, or `site_layout_assignments` changed.
