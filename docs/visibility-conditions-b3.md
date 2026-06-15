# Visibility Conditions — Phase B3

**Phase:** B3 (Master Implementation Plan Track B) · **Date:** 2026-06-12
**Status:** **B3a (server-evaluable `dateRange` condition) complete.** Client-only conditions (time-of-day, auth) + `runtime/conditions.js`, and more condition types, are B3b (rationale below).

B3 adds `advanced.conditions`: an AND-list of typed visibility conditions. B3a ships
the **server-evaluable `dateRange`** condition — evaluated by the public renderer at
render time; when a widget is hidden it is **omitted from the HTML entirely** (the §11
checklist's "leaves no trace" requirement). **Zero client JS.**

## B3a — date-range conditions ✅ (shipped)

- **Pure model + evaluator (`conditions.ts`)** —
  `VisibilityCondition = { type:"dateRange", start?, end? }` (ISO date/datetime),
  `VISIBILITY_CONDITION_TYPES`, `evaluateVisibilityConditions(list, { nowMs })` with
  **AND** semantics, a date-only `end` treated as inclusive **through that whole day**,
  and **fail-open** for unknown/not-yet-supported types (never hide content we can't
  evaluate). Plus `normalizeVisibilityConditions` (drops malformed / bound-less / unknown,
  caps at 8) and `validateVisibilityConditions`. 20 assertions.
- **Schema** — additive `DesignAdvanced.conditions?`. Normalized + validated in
  `design-style.ts` (`normalizeDesignAdvanced` / `validateDesignAdvanced` + known key).
- **Public renderer (`SectionRenderer`)** — before rendering each widget, evaluates its
  conditions against `{ nowMs: Date.now() }`; a failing widget returns `null` → **no
  placement divs, no trace** in the HTML.
- **Editor producer (`WidgetAdvancedControls`, Advanced tab)** — a "Display conditions"
  group: enable toggle + start/end `<input type="date">`, written through the existing
  `onAdvancedChange` merge path. Strings in `he.ts`.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `conditions` 20), Hebrew/RGL/package/migration
scans clean. **No migration, no package, no client JS.**

**Live browser QA (authenticated):** the editor Advanced tab renders the "תנאי תצוגה"
group; enabling it reveals the start/end date inputs (reverted after). The SSR-removal
logic is the 20-assertion evaluator + a trivial `return null` in the build-verified renderer.

## Deferred (B3b)

- **Client-only conditions** — time-of-day, auth state — emit `data-cond-*` + a tiny
  `runtime/conditions.js` (toggles visibility on the client). Must keep SSR content
  visible (fail-open), as B3a already does.
- **More condition types** — language (needs a language context), and the documented
  future set (geo, role granularity, content-value, inter-element value via the F2 forms
  variable bus). Each goes through the same normalize/validate allowlist.
- **Multiple conditions in the builder** — the model + evaluator already handle an AND-list
  of up to 8; the inspector currently authors a single `dateRange`.
- **Editor "hidden by condition" ghosting / state simulation** — the editor renders the
  widget normally today (conditions are public-only); a preview-state simulator is the
  editor story.

## B3b — client-only `timeOfDay` condition (2026-06-13)

**Status:** ✅ complete. Adds the first **client-evaluated** condition and the
`runtime/conditions.js` runtime.

- **Model** — `VisibilityConditionTimeOfDay {type:"timeOfDay", from?, to?}` ("HH:MM" 24h,
  inclusive). `from > to` is an **overnight** window that wraps midnight (e.g. 22:00–06:00).
  Added to the discriminated union; `SERVER_VISIBILITY_CONDITION_TYPES` (`dateRange`) and
  `CLIENT_VISIBILITY_CONDITION_TYPES` (`timeOfDay`) name the split.
- **Why it's client-only** — the server has no reliable visitor timezone, so a `timeOfDay`
  **fails open** at SSR (`evaluateVisibilityConditions` returns visible). The widget renders,
  and `SectionRenderer` emits `data-cond-time="<from>-<to>"` (open side ⇒ empty, e.g. `09:00-`)
  onto the widget's `display:contents` wrapper.
- **Runtime** — `public/runtime/conditions.js` (~1KB dependency-free IIFE) parses the attribute,
  evaluates the window against the **visitor's local clock**, and toggles inline
  `display:none` (which overrides `display:contents`). It re-checks every 60s so a widget
  appears/disappears at the boundary without a reload. **JS-off ⇒ content visible** (the correct
  fail-open behavior — we never withhold content for a condition we cannot evaluate).
- **Parity** — pure `parseHHMM` + `evaluateTimeOfDayWindow` (open bounds, overnight wrap) are
  asserted in TS; the runtime mirrors `evaluateTimeOfDayWindow` line-for-line.
- **Conditional load** — `GridPageRenderer` injects the script only when
  `sectionsNeedConditionsRuntime()` (deep scan incl. nested panels/cards) finds a client
  condition. Date-only pages ship **zero** public JS.
- **Inspector** — the conditions group now manages `dateRange` and `timeOfDay` as **independent**
  parts of the AND-list (toggling one no longer clobbers the other); `<input type="time">` for
  the window + a note that it uses the visitor's browser clock.

### Validation
Conditions assertions 20→~48 (HH:MM parse, window incl. open bounds + overnight wrap, SSR
fail-open, data-attr emission, hasClient/needsRuntime deep scan, normalize/validate, mixed
date+time list). tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. No migration, no package.

### Honest note
SSR renders the widget visible and the runtime hides it on load — so a visitor who should *not*
see a time-gated widget may glimpse it for a frame before the deferred script runs. This is an
inherent consequence of fail-open + JS-off-must-show; acceptable for time-gated promos. A
no-flash variant would require an inline blocking script (rejected) or server timezone (unknown).

## Still deferred
- **Auth-state** and **language** conditions (need Track S auth + an i18n surface).
- Multi-condition builder UI (model already supports an AND-list of up to 8) and editor
  "hidden by condition" ghosting / preview-state simulation.

## Next
The runtime-loading pattern is now shared by B2b/B2c, Countdown, and B3b; **W2** widgets reuse it.
