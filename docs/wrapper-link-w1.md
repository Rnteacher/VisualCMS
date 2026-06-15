# Wrapper Link — Phase W1 (vision §16)

**Phase:** W1 small addition (Master Implementation Plan §16 "Wrapper link") · **Date:** 2026-06-13
**Status:** **Complete.**

Makes a whole widget a clickable link — the common "clickable card / linked image / tappable
heading" pattern — via the Advanced tab, fully additively and with a strict href allowlist.

## Shipped

- **Schema** — `DesignAdvanced.wrapperLink?: { href: string; newTab?: boolean }`.
- **Pure core (`wrapper-link.ts`)** —
  - `sanitizeHref(raw)` → safe href or `null`. **Allowlist:** relative `/…` (not protocol-relative
    `//`), anchor `#…`, `https://`, `http://`, `mailto:`, `tel:`. **Rejects** `javascript:`/`data:`/
    `vbscript:`/`ftp:`, `//…`, backslashes, control chars, empties, non-strings, and >2048 chars.
  - `isWrapperLinkEligible(type)` — only **non-interactive content** widgets
    (image/heading/text/icon/shape/badge/frame/stats/chart/countdown/divider), so the wrapping `<a>`
    never nests another anchor or a button (valid HTML + a11y).
  - `normalizeWrapperLink` / `getWrapperLinkAttributes` (new-tab ⇒ `target="_blank"
    rel="noopener noreferrer"`, tab-nabbing safe).
- **Normalize + validate** — `normalizeDesignAdvanced` runs `normalizeWrapperLink` (drops an unsafe
  link); `validateDesignAdvanced` adds `wrapperLink` to the known-keys allowlist and rejects an
  unsafe href / unknown key / non-boolean `newTab`. So nothing unsafe can persist.
- **Renderer (`WidgetRenderer`)** — after composing the styled widget node, an **eligible** widget
  with a valid `wrapperLink` is wrapped in `<a class="cms-wrapper-link" …>` (`.cms-wrapper-link`
  inherits colour + removes underline + `display:block` so it doesn't restyle the content).
  Ineligible types and unsafe/absent hrefs render bare — **defence in depth**: the renderer
  re-sanitizes via `getWrapperLinkAttributes`.
- **Editor** — a "קישור עוטף" group in the Advanced tab, shown **only for eligible widget types**:
  href input + a new-tab checkbox + a safe-URL hint.

### Validation
`wrapper-link.assertions.ts` (34): `sanitizeHref` accept/reject matrix (incl. control char,
over-long, non-string, protocol-relative), eligibility (content yes / interactive+componentInstance
no), normalize (keep/drop/newTab), attributes (href-only vs target+rel, re-sanitize),
`DesignAdvanced` normalize+validate integration. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans
clean. **No migration, no package.**

## Deferred
- Wrapper link for **interactive** widgets (button/cta/cards/etc.) — would nest anchors; out of
  scope by design. (A button already has its own `href`.)
- Sharing one `sanitizeHref` with the per-widget `safeHref` helpers (NavWidget/SocialLinks) — a
  small future de-dup; left untouched to keep this change tight.

## Next
Remaining W1: Rich Text v2 (D2 contenteditable), legacy removal (D7-gated). Or a new track
(H1 header/footer units, M1 multi-canvas).
