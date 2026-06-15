# Rich Text v2 — in-house (W1)

**Date:** 2026-06-14
**Status:** ✅ Shipped in-house (no editor/sanitiser package). v1 `html` kept as a legacy fallback.
**No migration. No package.**

---

## The problem with v1

v1 stored `RichTextWidgetProps.html` — a raw HTML string — and rendered it via
`dangerouslySetInnerHTML` with **no sanitisation**. The type comment claimed "sanitised HTML", but the
renderer trusted whatever was stored (an author, a pattern import, or a direct DB edit could inject
`<script>`/`<img onerror>`/`javascript:` links). This is the one widget that did raw HTML passthrough,
against the platform's "structured model → safe emitter, never raw user HTML" rule.

## The decision (D2), resolved in-house

Two ways to make it safe: **(a)** sanitise the stored HTML — needs an HTML parser (a regex sanitiser is
notoriously bypassable; a real one is a *package*), or **(b)** replace raw HTML with a **structured model**
emitted to a fixed safe allowlist. **(b)** is the architecturally-correct, package-free choice and matches
how the whole platform works (gradients, icons, etc. are structured → emitted, never raw). So v2 is a
structured block model.

## What shipped

### Model — `rich-text-utils.ts`

- `RichTextRun = { text; bold?; italic?; href? }` (href sanitised via the shared allowlist).
- `RichTextBlock` = a text block (`paragraph|h2|h3|quote` with `runs`) **or** a list block (`ul|ol` with
  `items: RichTextRun[][]`).
- `RichTextWidgetProps = { html?; blocks? }` — `blocks` is v2; `html` stays as the legacy fallback.

### Safe emitter (the security boundary)

`renderRichTextHtml(blocks)` is the **only** producer of rich-text markup. It HTML-escapes all text, wraps
runs in `strong/em/a[safe href]`, and blocks in `p/h2/h3/blockquote/ul>li/ol>li`. It **never parses author
HTML** — it only ever emits the fixed allowlist — so injection is impossible by construction, with no
sanitiser dependency. External links get `rel="noopener noreferrer"`.

- `normalizeRichTextBlocks` validates/bounds the stored value (drops unknown block types, caps counts +
  text length, sanitises hrefs).
- The renderer prefers `blocks` (emitted safe), falling back to legacy `html` unchanged.

### Editor — `RichTextContentEditor`

Replaced the raw-HTML textarea with a **structured block editor**: add / reorder / remove blocks, a
block-type select, a text field with **bold / italic / link** toggles, and list-item add/remove. It
authors **single-run-per-block** content (the model supports multiple runs for import/round-trip). A
legacy-html widget shows a notice; adding a block replaces it (blocks win at render). `deepCloneRichTextProps`
ensures a duplicated widget doesn't share its block array.

## Verification

- `rich-text.assertions.ts` (32): `escapeHtml`; emitter tag mapping; **safety** — `<script>` and
  `<img onerror>` are escaped to harmless text, `javascript:` href dropped, safe http href → `<a … rel>`,
  relative href allowed, and a scan proving the emitter only ever yields allowlisted tags; normalize
  (drop unknown types/non-objects, sanitise hrefs, cap counts); renderer (v2 wins, v1 fallback, escapes,
  empty → nothing); editor-op immutability + deep-clone independence + legacy-html preservation.
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · no migration.

## Deferred

- **Multi-run inline editing** within a block (mixed bold/link mid-paragraph). The *model* supports it;
  the inspector authors single-run blocks. A richer inline editor is a UI follow-up (still no package
  required).
- **Migrating existing v1 `html` → blocks** — needs an HTML parser, so old html stays a rendered legacy
  fallback rather than being auto-converted.
