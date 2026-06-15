# Video Unification — Phase W1

**Phase:** W1 (Master Implementation Plan Track W / vision §19) · **Date:** 2026-06-13
**Status:** **Video unification complete.** Rich Text v2 and legacy removal remain in W1.

The plan's "video / embed merge": the `video` widget becomes the **single** widget for all video
sources — paste a YouTube/Vimeo link and it embeds; give it an uploaded/direct file URL and it plays
natively. Legacy `embed` widgets migrate to `video` automatically and behaviour-preservingly.

## Shipped

- **Detection (`embed-utils.ts`)** — `detectVideoSource(src, privacyEnhanced)` classifies a video
  `src` into `{kind:"embed", provider, embedSrc}` (YouTube/Vimeo, reusing the existing
  `parseEmbedUrl` for all URL variants — watch / youtu.be / shorts / embed / vimeo / player.vimeo),
  `{kind:"file", fileSrc}` (a safe direct or relative URL via `isSafeVideoUrl`), or `{kind:"none"}`.
  Privacy selects the `youtube-nocookie` host. Shared `buildEmbedSrcFor` + `canonicalProviderUrl`.
- **Schema** — `VideoWidgetProps += privacyEnhanced?`; `normalizeVideoProps` carries it.
- **Renderer (`VideoWidget`)** — renders an `<iframe>` (`data-video-kind="embed"`, lazy,
  strict-origin referrer, sandboxed `allow`) for an embed source, a native `<video>`
  (`data-video-kind="file"`) for a file source, or the empty placeholder. The old `EmbedWidget`
  is now redundant for content but kept for back-compat.
- **Migration (`validate.ts`)** — `normalizeGridPageLayout` converts every `embed` widget instance
  to `video` (`embedToVideoProps`), preserving the widget id + style/advanced/animation/preset.
  Because `normalizeGridPageLayout` runs on **editor-load, save, and render**, this is a true
  end-to-end migration: old pages open as video in the editor, persist as video on save, and render
  as video — and the output iframe is **identical** to what the embed produced (asserted).
- **Palette** — `embed` moved from the *media* group to the *legacy* group (like `cards`/`hero`/
  `cta`): still registered + renderable (back-compat, and it satisfies the palette assertion that
  every registry widget has a group → **widget count unchanged at 37**), but flagged legacy with a
  hint pointing authors to the Video widget. The Video editor gains a "paste a YouTube/Vimeo link or
  a video file URL" hint.

### Validation
New `embed-video-unification.assertions.ts` (33): `detectVideoSource` for every URL variant +
file/relative/unsafe/empty, privacy host, `embedToVideoProps` mapping (provider+id, url
pass-through, title/aspect/privacy carry, empty), **embed↔converted-video iframe-src equivalence**,
`normalizeGridPageLayout` migration (type→video, id + style preserved, src resolves to an embed),
render (youtube→iframe, mp4→`<video>`, garbage→placeholder). tsc ✓, build ✓, full sweep ✓ (existing
embed/media assertions still green — `EmbedWidget` + `buildEmbedSrc` unchanged), Hebrew/RGL scans
clean. **No migration (DB), no package.**

## Design notes
- **Behaviour-preserving, not destructive at the data layer** — the conversion is a pure normalize
  step; it only persists when a migrated page is saved through the normal save path. Any
  not-yet-migrated embed still renders correctly (via the converted video) on every read.
- **`embed` type retained** so historical data, the converter, and any in-flight editor session
  never hit an unknown type. A future hard removal (dropping the type + `EmbedWidget`) is a separate
  cleanup once no stored embeds remain — tracked with the **D7** legacy-removal pass.

## Deferred
- Hard removal of the `embed` widget type + `EmbedWidget`/`EmbedContentEditor` (D7-style cleanup).
- Video style presets (rounded/framed/offset-shadow) — covered by **W3** presets + Design tab.
- Lightbox / click-to-play poster overlay for embeds (a small `runtime/` enhancement, later).

## Next
Remaining W1: Rich Text v2 (D2 in-house contenteditable), legacy removal (hero/cta/cards + embed
hard-drop, owner-gated D7).
