# Media — Google Drive Pipeline Plan

> Planning document. No implementation in this pass. Do not change the database
> schema, install packages, introduce Supabase Storage, or modify widget props
> based on this document. Future implementation phases will reference this plan
> when proposing actual code changes.

Updated: 2026-05-24

---

## 1. Purpose

The Grid CMS Platform needs a canonical place to store media assets (images,
audio, video, and later documents). Google Drive is selected as that canonical
store. The rationale:

- **School ownership.** Schools already operate Google Workspace accounts.
  Drive-based media stays inside the institution's account, under existing IT
  governance and retention rules, regardless of where the CMS itself is hosted.
- **Independent of CMS storage quotas.** The CMS does not have to pay for or
  manage media storage, bandwidth, or backups. Drive handles it.
- **Accessible outside the CMS.** Teachers and staff can browse, organize,
  rename, and share media inside Drive directly. The CMS becomes a consumer of
  Drive, not a gatekeeper.
- **Fits the school workflow.** Drive is already the tool people use to share
  photos, posters, recordings, and PDFs. No new upload habit is required.
- **Proven pattern.** The previous Imri project used the same Drive-as-storage
  approach successfully. We are not inventing a new pipeline — only adapting a
  pattern that already works for this audience.

Strategic decision: **Drive is the source of truth for binary media. The CMS
stores metadata and Drive references only.**

---

## 2. Non-goals for MVP

To keep this scope honest and prevent overbuild, the following are explicitly
**out of scope** for the first media phases:

- **No Supabase Storage.** Not introduced unless Drive proves insufficient
  (e.g. permission limitations, throttling, or video playback issues that block
  the school site). Re-evaluation must be an explicit project-owner decision.
- **No binary blobs in the database.** No `bytea`, no base64, no embedded data
  URLs persisted to `pages.layout` or any other table.
- **No DAM features.** No collections, smart albums, AI tagging, face
  recognition, or rights management.
- **No anonymous/public upload.** No public-facing "upload a photo" widget.
  Authoring stays inside the protected admin area.
- **No generic third-party file-host abstraction.** We are not trying to
  support Dropbox, OneDrive, S3, Cloudinary, etc. simultaneously. Drive only.
- **No immediate Google Picker integration.** Picker may come later (Phase 3+)
  with explicit approval. The first phases work with URL/file-ID input or a
  CMS-internal media browser.
- **No breaking change to raw URL widgets.** Existing `ImageWidgetProps.src`
  and `HeroWidgetProps.backgroundImageUrl` must continue to work unchanged in
  the first phase. Media-asset references are additive.

---

## 3. Proposed Architecture

Three layers, each with a clear responsibility:

### Google Drive (storage)

- Holds the actual binary files: images, audio, video, documents.
- Owned by a school account (service account or a designated workspace user).
- Organized in a canonical folder, e.g.
  `Schools/<School Name>/CMS Media/{images, video, audio, documents}`.
- Sharing model is set per file/folder by school admins, not by the CMS.
- Drive remains usable independently — if the CMS is offline, media is still
  accessible directly.

### CMS database (metadata only)

- Stores references to Drive files, never their bytes.
- Each row carries: Drive file ID, mime type, kind (image/video/audio/…),
  display name, derived URLs (thumbnail/preview/embed/download), optional
  dimensions, optional duration.
- Site-scoped (`site_id`) so multi-site setups remain isolated.
- Source of truth for "what media exists in this CMS"; Drive is the source of
  truth for the bytes.

### Admin UI (authoring)

- Phase 1: improved inspector hints when a Drive URL is pasted into existing
  raw URL fields.
- Phase 2+: a media library view backed by the `media_assets` table.
- Phase 3+: a media picker dialog reusable from any widget (Image, Hero,
  future Video/Audio).
- Authentication: admins must already be signed in via the existing Google
  OAuth flow. No anonymous media operations.

### Public renderer (read-only)

- Receives a resolved usable URL (e.g. a Drive `thumbnail?id=` URL for images,
  an `embed` URL for video). Does **not** call the Drive API at request time.
- Widgets remain unaware of "Drive vs. raw URL" — they consume a single
  resolved URL string, exactly as today.
- No Drive SDK, no service-account credentials, no editor-only libraries.

---

## 4. Proposed Data Model

> Proposed only. **Do not create this migration in this planning pass.** The
> shape below is the target the next planning iteration will refine before any
> migration is written.

Table: `media_assets`

| Column | Type | MVP? | Notes |
|---|---|---|---|
| `id` | uuid PK | MVP | Standard surrogate key. |
| `site_id` | uuid FK | MVP | Site-scoped. Indexed. |
| `drive_file_id` | text | MVP | Drive file ID. **Unique per `(site_id, drive_file_id)`.** |
| `name` | text | MVP | Display name shown in the picker; defaults to the Drive file name. |
| `mime_type` | text | MVP | Original Drive mime type. Drives the `kind` derivation. |
| `kind` | enum | MVP | `image` \| `video` \| `audio` \| `document` \| `other`. Derived from mime. |
| `thumbnail_url` | text nullable | MVP | Drive thumbnail URL (or derived). Renderer-safe URL. |
| `preview_url` | text nullable | Later | Larger preview, e.g. inline `<img>` source for image widgets. |
| `embed_url` | text nullable | Later | Drive `preview`/`embed` URL for video/audio. |
| `download_url` | text nullable | Later | Original-file URL for document widgets. |
| `width` | int nullable | Later | Image/video width. Refreshed from Drive metadata. |
| `height` | int nullable | Later | Image/video height. |
| `duration_seconds` | int nullable | Later | Audio/video duration. |
| `created_at` | timestamptz | MVP | Standard. |
| `updated_at` | timestamptz | MVP | Standard. |

Notes:

- **Uniqueness.** The natural key is `(site_id, drive_file_id)`. Two sites may
  legitimately reference the same Drive file, but the same site should not
  register the same Drive file twice.
- **Refresh semantics.** Metadata (name, mime, width, height, duration) may
  drift from Drive over time. Provide a server-only refresh path later;
  metadata is best-effort, not authoritative.
- **Derived vs. stored URLs.** Drive thumbnail URLs follow a stable pattern
  (`https://drive.google.com/thumbnail?id=<id>`). These can be **derived** at
  read time from `drive_file_id` and do not strictly need to be stored. We
  store them only if a future renderer requires variants (size hints) that the
  derivation pattern does not encode.
- **No tokens in this table.** Access tokens, refresh tokens, and any OAuth
  state live in a separate, server-only table (or environment), never in
  `media_assets`.
- **No bytes.** Reaffirming: no binary payloads in this row.

---

## 5. Widget Compatibility Strategy

Current widget props:

- `ImageWidgetProps.src: string`
- `HeroWidgetProps.backgroundImageUrl: string | null`

Both are raw URLs. They must keep working.

**Evolution path (additive only):**

1. Keep the existing raw URL fields. Do not deprecate them in Phase 1 or 2.
2. Once `media_assets` exists (Phase 2), add **optional** sibling fields on
   the same widget props:
   - `ImageWidgetProps.mediaAssetId?: string`
   - `HeroWidgetProps.backgroundMediaAssetId?: string`
3. Renderer resolution order:
   1. If `mediaAssetId` is present → look up the asset, resolve the right URL
      (thumbnail/preview/embed for the widget context), and render that.
   2. Otherwise fall back to the raw URL field.
   3. If neither is set, render nothing (current behavior).
4. The schema change in step 2 must be a **separate, reviewed task**. This
   planning document does not authorize editing `schema.ts`.

**Migration path:**

- Existing published pages continue to render via raw URLs with zero changes.
- New widgets created through the picker carry `mediaAssetId` and ignore the
  raw URL field.
- An optional one-shot helper (later) can scan existing widgets for Drive URLs
  the system recognizes, register them as `media_assets`, and link them via
  `mediaAssetId`. This is a convenience, not a requirement.

This pattern keeps backward compatibility absolute and turns the media library
into an opt-in upgrade rather than a forced migration.

---

## 6. Google Drive URL Strategy

Drive exposes the same file under many URL shapes. The CMS must accept the
common ones in any field that takes a Drive reference.

Supported input shapes (to recognize, not to invent):

| Shape | Example | Notes |
|---|---|---|
| Bare file ID | `1AbCDefGHIjkLmnoPQR_stuVWxyz` | Treat as canonical. |
| Share URL | `https://drive.google.com/file/d/<id>/view?usp=sharing` | Strip path/query. |
| `open?id=` | `https://drive.google.com/open?id=<id>` | Extract `id` query param. |
| `uc?id=` | `https://drive.google.com/uc?id=<id>&export=download` | Extract `id`. |
| `thumbnail?id=` | `https://drive.google.com/thumbnail?id=<id>&sz=w800` | Extract `id`. |
| Preview/embed | `https://drive.google.com/file/d/<id>/preview` | Extract `id`. |
| Docs/Slides/Sheets | `https://docs.google.com/document/d/<id>/edit` | Out of scope for media MVP. |

Plan a pure helper in a later phase:

```ts
// src/lib/media/drive-url.ts (to be created in Phase 1)
export function parseDriveFileId(input: string): string | null;
```

Rules for the helper:

- Pure function. No fetch. No Drive API call. No `window`/`document`.
- Returns the file ID if any recognized shape matches, otherwise `null`.
- Accepts bare IDs (heuristic: alphanumeric + `_-`, length within Drive's
  observed range) and returns them unchanged.
- Covered by a package-free assertions file following the existing
  `*.assertions.ts` convention.

Not in scope yet: a `buildDriveThumbnailUrl(fileId, size)` or
`buildDrivePreviewUrl(fileId)` builder. Those land alongside the picker.

---

## 7. Public Access and Permissions

This is the highest-risk design question. Drive's permission model is rich,
and getting it wrong breaks the public website.

**Two viable models for the public website:**

1. **"Anyone with the link" Drive files.** Simplest. The CMS stores the file
   ID; the public renderer emits a Drive URL the browser fetches directly. No
   server-side proxy needed. Requires school admins to confirm files in the
   media folder are link-shared.
2. **Authenticated proxy.** The CMS exposes a server route like
   `/media/<asset-id>` that streams the file using a service account. Files
   stay Drive-private. Higher complexity, higher control, higher cost
   (bandwidth flows through the CMS server).

**Recommended MVP stance:** model 1 — anyone-with-link. Document the
constraint clearly in the admin UI. Re-evaluate proxying only if (a) the
school requires it for privacy or (b) Drive throttles direct hotlinking at
public-website volumes.

**For school-internal content** (staff dashboards, private documents), Drive
files should remain private and the consumer must be an authenticated admin
view. The MVP does not need internal-only media; flag it as a later concern.

**Risks to document and re-test before launch:**

- **Hotlinking and throttling.** Drive may rate-limit direct `thumbnail?id=`
  requests under traffic spikes. Mitigation: thumbnail caching via a Next.js
  image loader/CDN, or fall back to the authenticated proxy model later.
- **Thumbnail freshness.** Drive thumbnails update asynchronously after
  upload. The first request to a freshly uploaded image may return a generic
  placeholder.
- **Broken permissions.** If a school admin removes link-sharing on a file
  referenced by a published page, the public site shows a broken image. The
  media library should surface "this asset is no longer reachable" warnings
  during a later sync pass.
- **Video/audio playback quirks.** Drive's `preview` iframe works in browsers
  but is cumbersome to style. Native `<video>`/`<audio>` against a Drive URL
  is unreliable for some mime types. Plan to evaluate per-format in Phase 5.
- **CORS.** Drive does not generally permit cross-origin `fetch` of file
  contents from a browser. Stick to URL-as-`<img src>`/`<video src>` rather
  than client-side fetch-then-render.

---

## 8. Thumbnail and Preview Strategy

| Kind | Editor preview | Public render |
|---|---|---|
| **Image** | Drive `thumbnail?id=<id>&sz=w400` for the picker, larger size for the inspector. | Drive `thumbnail?id=<id>&sz=w1600` (or preview URL) for `<img src>`. |
| **Video** | Drive thumbnail (poster frame Drive generates) + duration overlay. | `<iframe>` Drive preview URL **or** custom poster + `<video>` against a resolved URL — to be decided in Phase 5 after testing. |
| **Audio** | Static icon thumbnail + duration. | Static icon + `<audio>` element against a resolved URL — to be decided in Phase 5. |
| **Document** | Drive icon thumbnail + file name. | Download link or Drive preview iframe; not part of MVP widgets. |

Implementation notes:

- Image thumbnails are the safest and most useful Drive feature. Phase 1's
  inspector hint can already render a thumbnail preview for a recognized
  Drive image URL, with no schema change required.
- Video posters: prefer Drive's auto-generated thumbnail when available; fall
  back to a generic placeholder.
- Audio: there is no Drive-native waveform. A widget-supplied custom
  thumbnail field will exist on the audio widget later (Phase 5).
- The Imri project uses a similar approach. Do **not** copy code from that
  repo verbatim. Patterns may inspire the helper signatures; implementations
  must be re-derived for this codebase.

---

## 9. API / Integration Phases

Phased plan. Each phase is independently shippable and reviewable.

### Phase 1 — Documentation + URL parsing (smallest slice)

- Keep raw URL fields as-is.
- Add `src/lib/media/drive-url.ts` with the pure `parseDriveFileId` helper.
- Add `src/lib/media/drive-url.assertions.ts` covering the URL shapes in §6.
- Improve the inspector hint for Image/Hero URL fields: if the pasted value
  resolves to a Drive file ID, show a small "Drive file detected" badge and a
  thumbnail preview built from the derived `thumbnail?id=` URL.
- No DB changes. No package additions. No widget prop changes.

### Phase 2 — `media_assets` table + server CRUD

- Add a Supabase migration for the MVP columns from §4 (local DB only).
- Add server-only CRUD helpers (`createMediaAsset`, `getMediaAsset`,
  `listMediaAssets`, `deleteMediaAsset`).
- No upload. Authors can **register** an existing Drive file by ID/URL through
  a minimal admin form.
- No widget changes yet.

### Phase 3 — Media picker UI

- Build an admin media library page that lists registered assets with
  thumbnails, kind filter, and search.
- Build a reusable picker dialog.
- Add the optional `mediaAssetId` / `backgroundMediaAssetId` prop fields
  (separate, reviewed schema task) and wire Image + Hero widgets to the
  picker. Raw URL fallback preserved.
- Update the public renderer to prefer `mediaAssetId` over raw URL.

### Phase 4 — Google Drive API integration

- Server-side Drive API access via a school-owned service account **or**
  admin-authorized OAuth (decision deferred to the open questions in §11).
- Background sync: list the canonical Drive folder, upsert assets into
  `media_assets`, refresh metadata.
- Optional server-side upload route (`POST /admin/media/upload`) that streams
  the file to Drive and registers the resulting asset. No client-side
  service credentials, ever.

### Phase 5 — Media widgets

- Add Video, Audio, and (optionally) Document/Download widgets to the
  registry, each consuming a `mediaAssetId`.
- Renderer integration per §8.
- Editor controls for poster/thumbnail overrides where appropriate.

---

## 10. Security Model

Hard rules for any Drive integration code, today and in the future:

- **Google credentials are server-only.** Service account JSON, OAuth client
  secrets, and refresh tokens never appear in client bundles, public env vars,
  or commit history.
- **No `NEXT_PUBLIC_*` Drive credentials.** Configuration uses server-only
  env vars (e.g. `GOOGLE_SERVICE_ACCOUNT_JSON`).
- **OAuth tokens stored securely.** If a user-OAuth model is adopted later
  (rather than service account), refresh tokens land in a server-only table
  with RLS, never returned to the browser.
- **Ownership model deferred.** Service account vs. school-owned admin OAuth
  is an open question (§11). Both models satisfy "credentials server-only" but
  have different trust/operational tradeoffs.
- **No remote Supabase changes.** Per existing safety rules, all migrations
  in Phases 2+ apply to local Supabase only until explicitly approved.
- **No public write.** All media-asset create/update/delete endpoints require
  an authenticated admin session (existing Google OAuth admin auth).
- **Renderer never holds credentials.** The public renderer reads resolved
  URLs from the database; it must not import Drive SDKs or read service
  credentials.
- **Audit-friendly.** Server-side write helpers should log who registered or
  modified an asset (use the existing admin user identity).

---

## 11. Open Questions

These need a decision from the project owner before Phase 2 begins:

1. **Canonical Drive folder.** Which Drive folder (or folder per school) is
   the root for CMS media? Folder ID(s) needed.
2. **Public vs. internal.** Is media on the public website only, or also
   inside staff-only views? If both, the proxy model (§7) becomes necessary
   sooner.
3. **Account ownership.** Will files be owned by a single school service
   account, by an admin's personal Google account, or by individual staff?
   This drives the Phase 4 credential model.
4. **Upload from CMS, or pick-only?** Does the CMS need to upload to Drive,
   or is it sufficient that staff upload to Drive directly and the CMS only
   selects?
5. **Google Picker.** Is the native Google Picker API desired in a later
   phase, even though it adds a client-side Google script dependency?
6. **Video/audio delivery.** Embed Drive's preview iframe, link out to Drive,
   or stream through the CMS server? Probably per-format, but the default
   matters.
7. **Privacy constraints.** Any rules around student photos (consent forms,
   restricted publication, expiration dates)? This may force the proxy model
   or a "school-internal only" flag on assets.
8. **Multi-school cardinality.** Is one CMS instance ever multi-school, or
   one instance per school? Affects whether Drive credentials are
   per-`site_id` or global.

---

## 12. Recommended Next Implementation Step

Smallest useful next coding task after this plan is accepted:

**Create `src/lib/media/drive-url.ts` with a pure `parseDriveFileId` helper,
plus a package-free `src/lib/media/drive-url.assertions.ts` covering every
URL shape in §6.**

Scope of that next task:

- New file: `src/lib/media/drive-url.ts`. Single pure exported function
  `parseDriveFileId(input: string): string | null`. No React. No Drive SDK.
  No fetch. No DOM access.
- New file: `src/lib/media/drive-url.assertions.ts` following the existing
  `*.assertions.ts` convention (compiled by `tsc`, runnable with `npx tsx`,
  not imported by runtime code).
- No DB changes.
- No widget changes.
- No package additions.
- Add a Hebrew label or two to `src/lib/i18n/he.ts` only if the helper is
  surfaced in the inspector hint as part of the same task; otherwise defer.

After that helper exists, Phase 1's inspector hint becomes a small, isolated
follow-up.

---

## Related Documents

- `docs/ROADMAP.md` — שלב 9 (Media Library) currently mentions Supabase
  Storage. This plan supersedes that bullet: Drive replaces Storage as the
  canonical media backend unless Drive proves insufficient.
- `docs/state/PROJECT_STATE.md` — links to this document under the media
  strategy note.
- `docs/SYSTEM_SPEC.md` — the broader system architecture this plan must fit
  within (canonical schema, editor/renderer separation, RTL, Hebrew rules).
