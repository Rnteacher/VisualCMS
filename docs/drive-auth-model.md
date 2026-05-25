# Drive Auth & Ownership Model — Decision Document

> Planning document. **No implementation in this pass.** Do not install
> packages, do not add Drive API calls, do not change the database schema,
> do not change widget schema, do not modify the media picker, and do not
> add upload routes based on this document alone. This document defines the
> ownership/auth model that future implementation phases (4B onward) will
> follow.

Updated: 2026-05-24
Author: Phase 4A (Drive auth/ownership planning)
Supersedes: §11 question 3 of [`media-drive-plan.md`](./media-drive-plan.md)
("Account ownership.")

---

## 1. Purpose

Before the CMS makes any Google Drive API call — for folder sync, metadata
refresh, or future upload — it must answer one architectural question:

> **Whose Google identity does the CMS act as when it touches Drive, and
> which Drive folder does that identity own or have access to?**

The wrong answer here forces costly migrations later: files end up in a
personal account that leaves the school, or in a service identity that no
one at the school can manage. This document picks one model, explains the
alternatives, and locks the security posture so all Phase 4 work proceeds
on a stable foundation.

---

## 2. Context — Current Media Architecture

Established and unchanged by this document:

- **Google Drive is the canonical binary store.** The CMS never persists
  binary content (no Supabase Storage, no `bytea`, no base64).
- **`media_assets` stores metadata only.** Row shape: `site_id`,
  `drive_file_id`, `name`, `mime_type`, `kind`, `thumbnail_url`,
  `preview_url`, `embed_url`, `download_url`, optional `width`/`height`/
  `duration_seconds`. Unique on `(site_id, drive_file_id)`.
- **Registration is manual.** `RegisterMediaForm` posts a Drive URL or
  bare file ID, a display name, and a MIME type to
  `POST /admin/media/register`. The server normalises the ID via
  `parseDriveFileId` and upserts into `media_assets`. No Drive API call
  is made — the file's existence on Drive is taken on faith.
- **Picker reads DB only.** `MediaAssetPickerModal` fetches
  `/admin/media/picker?kind=image&q=…`, which returns rows from
  `media_assets`. No Drive API in the modal, route, or renderer.
- **Public preview uses stored URLs.** `preview/[slug]` calls
  `resolveMediaAssets(page.layout)`, which queries `media_assets`, then
  passes a `MediaAssetMap` to `GridPageRenderer`. The renderer reads
  `preview_url` / `thumbnail_url` / `download_url` and emits them as raw
  `<img src>` etc. The browser fetches Drive directly — no proxy.
- **Thumbnails are derived.** For images and videos, `buildDriveThumbnailUrl`
  produces `https://drive.google.com/thumbnail?id=<id>&sz=w<n>` deterministically
  from the file ID. No API call required.

What this means for Drive auth:

- **No Drive API code exists today.** No service account JSON, no OAuth
  client, no `googleapis` package. The codebase is a clean slate.
- **Public reads bypass the CMS entirely.** Site visitors hit Drive
  directly. The Drive permission on each file is what makes public render
  work — not anything the CMS does at request time.
- **Authoring is also low-touch.** An admin already had to know the Drive
  file ID to register an asset, which means they already had access in
  some Google identity. The CMS is, today, a passive bookmark store.

Phase 4 changes this: the CMS will start *listing*, *uploading*, and
*refreshing* files in Drive. That requires a chosen identity.

---

## 3. Options Considered

Five viable models. Each is rated for: setup friction, ownership
durability (does it survive staff turnover?), permission scope, blast
radius if credentials leak, and fit for the school's expected scale
(single tenant, few admins, low write volume).

### Option 1 — School shared Google account (admin-authorized OAuth)

A dedicated Google account (e.g. `cms@<school-domain>`) owns the
`CMS Media` folder. A trusted school admin runs a one-time OAuth flow
that authorizes the CMS app to act as that account. The CMS stores the
resulting refresh token server-side and uses it for all Drive API calls.

**Pros**
- Files are clearly owned by "the school," not a person.
- Survives staff turnover — the shared account stays even if its
  registrant leaves; only the refresh token may need re-issuing.
- Works with a regular `@gmail.com` account or a Workspace account; does
  not require Workspace admin involvement.
- Permission scope is the account's own Drive — narrow and predictable.
- Refresh token is server-only; never exposed to admins or browser.

**Cons**
- Requires Google's "Test users" / app verification dance if the OAuth
  client is unverified and the account is outside the developer's project.
- Refresh tokens can expire under specific Google policies (idle, password
  change, revocation). Re-auth is a manual but isolated incident.
- A single account is a single point of failure — if it gets locked,
  Drive access stops until recovery.

### Option 2 — Workspace service account with domain-wide delegation

The school's Google Workspace admin grants a service account permission
to impersonate users in the domain. The CMS uses the service account to
act as a specific user (typically the same shared `cms@` user from
Option 1) for Drive operations.

**Pros**
- No refresh token rotation; service-account JWTs are renewed
  automatically by the SDK.
- Stronger separation: the credential is bound to the service identity,
  not to any human's interactive session.
- Scales naturally to multi-tenant Workspace setups.

**Cons**
- Requires a Workspace admin to enable domain-wide delegation and grant
  the specific OAuth scope. Not all schools will permit this.
- Service-account JSON is a long-lived, broad credential that must be
  protected like a database password.
- Files created by the service account (without `subject` impersonation)
  are owned by the service account, not the school — they "live" in
  Google's service-account quota and can vanish if the project is
  deleted. Impersonation must be used carefully to keep ownership in the
  school's Drive.
- Overkill for a single-school MVP that has a few hundred media items.

### Option 3 — Service account shared into a specific folder

A service account is created. The school manually shares a single
`CMS Media` folder with the service account's email
(`<sa-name>@<project>.iam.gserviceaccount.com`) as Editor. The CMS uses
service account credentials for Drive API calls scoped to that folder.

**Pros**
- No Workspace admin required — any Drive user can share a folder.
- Service account does not need domain-wide delegation.
- Credential is server-only; no interactive OAuth.
- Permission scope is naturally folder-scoped (the SA can only touch
  what's shared to it).

**Cons**
- Files uploaded by the service account are *owned by the service
  account*. Even though they live "in" the shared folder, they consume
  the service account's quota and the school cannot move/delete them
  without an explicit ownership transfer (which requires Workspace
  admin and a same-domain target).
- For a Gmail-only school (no Workspace), ownership transfer is not
  possible. Files become orphaned if the GCP project is deleted.
- Quota: service accounts have a hard 0 GB Drive storage in personal
  Google accounts and limited quota in Workspace. Uploads will fail
  unless impersonating a real user (which loops back to Option 2).

### Option 4 — Per-admin OAuth

Every admin connects their own Google account on first login. The CMS
stores per-user refresh tokens and uses the currently-acting admin's
credentials for Drive calls.

**Pros**
- No shared credential to leak.
- Permissions are bounded by what each admin can see in their own Drive.
- Audit-friendly: every Drive write is traceable to a real person.

**Cons**
- **Ownership chaos.** A file uploaded by Admin A is owned by Admin A.
  When Admin A leaves the school, their files leave with them — the
  CMS shows broken thumbnails. This is the *exact failure mode* this
  document exists to prevent.
- Multiple `media_assets` rows could reference files owned by different
  Drives, with no consistent permission model.
- Public link sharing is per-file, set by whoever uploaded.
- Editorial workflows ("delete this asset everywhere") become political.
- More OAuth tokens = larger attack surface.

Not recommended for the canonical media identity. May still be useful
for an optional "import from my Drive" gesture in a much later phase,
but never as the primary ownership model.

### Option 5 — Manual-only forever

Keep the current architecture: admins paste Drive URLs / file IDs into
the registration form, the CMS never talks to Drive. No upload, no
sync, no metadata refresh.

**Pros**
- Zero new attack surface.
- Zero credentials to manage.
- Already works.

**Cons**
- Authors must leave the CMS, find the file in Drive, share it
  publicly, copy the URL, then return. High friction.
- No detection when a Drive file is deleted, unshared, or renamed.
- No way to discover what's in the school's `CMS Media` folder from
  inside the CMS.
- Future widgets (video, gallery) become awkward without upload.

This is the *fallback*, not the destination. If Phase 4 stalls on
permissions/policy, we can ship Phase 3 features and revisit.

---

## 4. Recommendation

**Adopt Option 1 — School shared Google account, server-side OAuth —
as the canonical model for Phase 4.**

Justification, in order of weight:

1. **Ownership stays with the school by construction.** Files are
   created in `cms@<school>`'s Drive. They survive any individual
   admin's departure. They can be browsed, renamed, and shared from
   Drive's native UI by anyone with the shared account's password (or
   a Workspace admin with delegated access). The CMS is one consumer
   among many.
2. **No Workspace admin dependency.** The school doesn't need to enable
   domain-wide delegation, configure OAuth scopes globally, or grant
   anything at the organization level. A single Drive user can opt in.
   This is the lowest-friction path for schools that haven't fully
   embraced Workspace governance.
3. **Service-account ownership problem avoided.** Option 3's
   "files owned by the SA" issue is the single biggest footgun in
   Drive integrations — fine for ephemeral data, catastrophic for an
   archive the school wants to keep. Option 1 sidesteps it entirely:
   ownership matches user expectation ("our school owns our photos").
4. **Storage duplication avoided.** All assets live in one Drive folder
   tree. The CMS does not maintain a parallel copy. Deleting from Drive
   is the canonical "delete the file"; deleting from `media_assets` is
   the canonical "forget the registration". These are intentionally
   distinct (see §5).
5. **Credential blast radius is bounded.** A leaked refresh token grants
   access to one Drive account, not to the entire Workspace domain.
   Rotating it requires one human re-auth, not a Workspace-wide policy
   change.
6. **Fits the MVP scale.** One school, a few hundred media items, a
   handful of admins. The simpler model wins.

**What the school sets up outside the codebase:**

1. Create or designate a Google account: `cms@<school-domain>` (or a
   `@gmail.com` if no Workspace).
2. In that account's Drive, create a folder called `CMS Media` (or the
   chosen canonical name). This folder is the root the CMS will sync.
3. Inside the CMS app's Google Cloud project:
   - Enable the Drive API.
   - Create an OAuth 2.0 Client ID of type "Web application".
   - Add the CMS callback URL as an authorized redirect URI (a new,
     dedicated one — *not* the same callback used for admin login).
4. Run a one-time interactive auth as the `cms@` account. The CMS
   receives an authorization code, exchanges it for a refresh token,
   and stores the refresh token in a server-only secret store (env var
   or a dedicated, RLS-protected row — decision deferred to Phase 4B).
5. Document the password/recovery contact for the `cms@` account in
   the school's IT runbook (not in this repo).

**Migration path if Option 1 stops fitting:**

- If the school later mandates Workspace governance, Option 1 can be
  retired in favor of Option 2 by re-authorizing as a service account
  with domain-wide delegation, impersonating the same `cms@` user.
  Existing `media_assets` rows continue to work because the Drive file
  IDs do not change.
- The `media_assets` schema is identity-agnostic. No DB migration is
  needed to switch auth models.

---

## 5. Security Requirements

These constraints apply to all Phase 4+ Drive integration code,
without exception:

- **Drive credentials are server-only.** Refresh tokens, OAuth client
  secrets, and any service-account JSON live in environment variables
  or server-only secret tables. They must never appear in:
  - client components (`"use client"`)
  - public env vars (`NEXT_PUBLIC_*`)
  - browser bundles
  - server logs (mask token values when logging errors)
  - commit history (use `.gitignore` and pre-commit secret scans)
- **No service-account key committed to the repo.** Ever. If a key
  needs to exist locally, it lives outside the working tree and is
  loaded via env var pointing to its path.
- **Use environment variables for all Drive config.** Proposed names
  (Phase 4B will finalize):
  - `GOOGLE_DRIVE_CLIENT_ID` (server-only)
  - `GOOGLE_DRIVE_CLIENT_SECRET` (server-only)
  - `GOOGLE_DRIVE_REFRESH_TOKEN` (server-only)
  - `GOOGLE_DRIVE_FOLDER_ID` (server-only; the canonical `CMS Media`
    folder ID)
- **Do not expose refresh tokens in public logs.** If a Drive API
  error includes the token, the error handler must redact it before
  logging or surfacing it to the admin UI.
- **Folder-scoped where possible.** The CMS should only request
  Drive scopes it actually needs:
  - `https://www.googleapis.com/auth/drive.file` — per-file access for
    files the app creates or that the user opens with the app. Preferred
    for upload-only flows.
  - `https://www.googleapis.com/auth/drive.readonly` — read access for
    sync flows.
  - Avoid `https://www.googleapis.com/auth/drive` (full Drive access)
    unless folder-scoped alternatives genuinely cannot do the job.
- **Admin routes remain protected by Google OAuth/Supabase auth.** The
  existing `/admin/*` middleware proxy is the gatekeeper. Drive-touching
  routes (`/admin/media/sync`, future `/admin/media/upload`, etc.) sit
  under `/admin/*` and rely on it.
- **`siteSlug` stays server-hardcoded.** As today, all Drive-touching
  routes use `"local-site"` server-side, never accept it from the
  request body.
- **Drive file deletion is not implicit.** Deleting a row from
  `media_assets` (via `/admin/media/[assetId]/delete`) must continue to
  leave the Drive file untouched. If "delete from Drive too" becomes a
  feature, it is a separate, clearly-labelled action with its own
  confirmation, not a side effect of metadata deletion.
- **No client-side Drive calls.** The browser never holds Drive
  credentials. All Drive interaction happens in route handlers or
  server actions.
- **Rate-limit defense.** Phase 4C/4D code must handle Drive's
  rate limits gracefully (exponential backoff, surfacing a clear admin
  error rather than retrying in a tight loop).

---

## 6. Proposed Folder Structure

The canonical Drive folder structure, owned by the `cms@` account:

```
CMS Media/
├── images/
├── video/
├── audio/
├── documents/
└── archive/      ← optional, holds retired-but-kept assets
```

**Discussion:**

- **Are kind subfolders required?** No — `media_assets.kind` already
  carries the discriminator, derived from MIME. The CMS does not *need*
  the subfolder structure to function. But the school admins do, when
  they browse Drive directly. Kind-based subfolders are a courtesy to
  human users.
- **Should the CMS create subfolders later?** Yes, lazily. Phase 4E
  (upload) should create the appropriate subfolder if it doesn't exist,
  based on the MIME type of the upload. Existing structure is honored.
- **Should manually-organized folders be supported?** Yes. If a school
  admin reorganizes inside Drive (e.g. `images/2026/posters/`), the
  CMS should still find those files via the recursive sync. The CMS
  does *not* enforce a structure — it accepts what's there.
- **Recursive or single-level sync?** Recursive. Limiting to one
  level breaks the moment an admin makes a subfolder for organization.
  Phase 4C should walk the tree from the configured root folder. A
  reasonable safety cap (e.g. 5 levels, 5000 files per sync) prevents
  runaway behavior.
- **Archive folder.** `archive/` is documented as a convention for
  files the school wants to keep but not see in the active picker. The
  CMS does *not* need to enforce this initially. Later, the sync layer
  could mark assets from `archive/*` as inactive in `media_assets`.

---

## 7. Public Access Strategy

**MVP recommendation: "anyone with the link can view" for assets used
on the public website.**

- The public renderer emits Drive URLs directly into `<img src>`.
  Browsers fetch Drive without any CMS server involvement.
- This requires the Drive file's sharing permission to be "Anyone with
  the link" — set by an admin in Drive's UI, or set programmatically
  in a future Phase 4F helper.
- The CMS stores `thumbnail_url`, `preview_url`, `embed_url`, and
  `download_url` on the asset row. The renderer prefers `preview_url`,
  falling back to `thumbnail_url`, then `download_url`. This is the
  current `pickAssetUrl` behavior in `WidgetRenderer` and stays.

**Do not build a CMS proxy in MVP.** A proxy route (e.g.
`GET /media/<asset-id>` that streams from Drive using the server's
credentials) is the contingency, not the default. Reasons:

- It pushes Drive bandwidth through the CMS server (cost, latency).
- It removes browser-level caching of Drive's CDN.
- It defeats the simplicity that made Drive attractive in the first
  place.

**Build the proxy only if** one of these triggers occurs:

- Drive throttles direct hotlinking at observed traffic volumes.
- The school adopts a privacy policy that forbids public Drive links
  for student photos.
- A category of asset (e.g. internal staff documents) must be visible
  to authenticated admins only.

**When public preview cannot load a file** (file deleted, unshared,
or permission downgraded after publish):

- The browser receives a 401/403/404 from Drive. The widget shows a
  broken-image icon by default.
- Phase 4D's metadata refresh can detect this server-side and surface
  a "broken asset" warning in `/admin/media`. The public renderer
  itself does not need to change — it remains a dumb URL emitter.

**Hotlinking & throttling risks** (carried over from `media-drive-plan.md` §7):

- Drive may rate-limit `thumbnail?id=` URLs under heavy traffic.
- Thumbnails are eventually consistent — freshly-uploaded images may
  return a generic placeholder for a few minutes.
- CORS prevents `fetch()` of file contents in the browser; stick to
  URL-as-`src`.

---

## 8. Future Phases

This document closes Phase 4A. Subsequent phases:

### Phase 4B — Environment / Config Scaffold

- Create `src/lib/drive/config.ts` (server-only) that reads and
  validates the env vars listed in §5. Throws a clear error at startup
  if a required var is missing.
- Optional: a tiny smoke-test route (e.g.
  `GET /admin/media/drive-status`, admin-only) that exchanges the
  refresh token for an access token and reports `{ ok: true }` or the
  error, *without* listing files. This proves auth works before any
  list/upload code is written.
- No `googleapis` SDK install yet — a manual `fetch()` to the Google
  OAuth2 token endpoint is sufficient for the smoke test. Package
  decision happens in 4C alongside actual API use.
- No DB changes. No client UI changes. No widget changes.

### Phase 4C — Drive Folder Listing Sync

- Add a Drive client wrapper (`src/lib/drive/client.ts`, server-only)
  that uses the refresh token to obtain access tokens.
- Add `syncDriveFolder(folderId)` which lists files recursively (with
  cap) and upserts into `media_assets` on `(site_id, drive_file_id)`.
- Existing rows are updated (`name`, `mime_type`, `thumbnail_url`,
  `preview_url`, `embed_url`, `download_url`). Deleted files in Drive
  do *not* trigger DB deletion (decision: surface as warnings only).
- Surface as an admin-only route like `POST /admin/media/sync` plus a
  button in `/admin/media`.
- Decide at this phase: install `googleapis` (full SDK) vs. continue
  with hand-rolled `fetch()`. Default lean: hand-rolled — Drive's REST
  surface for list/get is small.

### Phase 4D — Metadata Refresh

- Reuse the Phase 4C client to refresh existing rows without listing
  the whole folder. Per-asset refresh action; bulk-refresh button.
- Optional: track `last_synced_at` (schema change — separate task).
- No public renderer changes.

### Phase 4E — Upload to Drive

- New route: `POST /admin/media/upload` (admin-only, multipart body).
- Streams the upload to Drive via resumable-upload endpoints into the
  appropriate kind subfolder.
- On success, creates a `media_assets` row.
- No Supabase Storage. No client-side direct-to-Drive upload (that
  would require browser-side credentials).
- Size limits enforced server-side.

### Phase 4F — Permission Tooling (optional)

- Helper that checks the sharing permission on a Drive file and reports
  it in `/admin/media`.
- Optional "share publicly" / "make private" actions (with strong
  confirmation prompts).
- Subject to project-owner approval — touches school privacy policy.

---

## 9. Open Questions for the Project Owner

The recommendation in §4 is the default if no preference is expressed.
The following questions, if answered, may narrow or adjust it:

1. **Is the school using Google Workspace, or only personal Google
   accounts?** Affects feasibility of Option 2 (Workspace-only).
2. **Is there an existing shared school account that should own the
   media folder?** If yes, can it be reused, or does a new one need
   to be created?
3. **Can the school create a dedicated `CMS Media` Drive folder, and
   share its ID with the developer for `GOOGLE_DRIVE_FOLDER_ID`?**
4. **Should media be public by default?** Or should every asset start
   restricted and require an explicit "publish" action?
5. **Are student images/videos allowed to be public on the school
   website?** Critical for the §7 public-access decision; may force
   a proxy model or per-asset visibility flag.
6. **Should the CMS upload files to Drive, or only sync/select existing
   Drive files?** Affects whether Phase 4E is in scope at all.
7. **Should folder sync be recursive into subfolders?** Default
   recommendation is yes; project owner can override.
8. **Who is allowed to delete Drive files via the CMS?** Recommendation:
   no one. Drive deletion stays a manual operation in Drive's UI.
9. **Is service-account / domain-wide delegation available** if the
   school later decides to move from Option 1 to Option 2?
10. **What's the retention policy for `archive/`?** Does the CMS need
    to enforce anything, or is it purely a human convention?

---

## 10. Related Documents

- [`media-drive-plan.md`](./media-drive-plan.md) — original media
  architecture plan. This document refines §11 question 3 ("Account
  ownership") into a concrete recommendation.
- [`state/PROJECT_STATE.md`](./state/PROJECT_STATE.md) — current
  project state; links here from the media strategy section.
- [`ROADMAP.md`](./ROADMAP.md) — שלב 9 (Media Library). Drive replaces
  Supabase Storage as the canonical media backend per Phase 3 of
  `media-drive-plan.md`. The Drive auth/ownership decision in this
  document feeds Phases 4B–4F.
