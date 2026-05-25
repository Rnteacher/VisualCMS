"use client";

/**
 * DriveUploadForm
 *
 * Client component that uploads a local file to the canonical Google Drive
 * folder by POSTing multipart/form-data to /admin/media/upload.
 *
 * No Supabase import.  No Drive credentials are referenced here — the route
 * handler reads them server-side.  The file Blob lives in the FormData object
 * we pass to fetch(), not in React state.
 *
 * Limitations (Phase 4E):
 *   - One file at a time.
 *   - No drag-and-drop.
 *   - No client-side resize/transcoding.
 *   - Size limit (25MB) is enforced server-side; the client also shows it.
 */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

const t = he.admin.media;

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

type Status =
  | { type: "idle" }
  | { type: "uploading" }
  | { type: "success" }
  | { type: "error"; message: string };

function errorMessageForCode(code: string | undefined): string {
  switch (code) {
    case "invalid_upload_file":
      return t.invalidUploadFile;
    case "upload_too_large":
      return t.uploadTooLarge;
    case "unsupported_upload_mime_type":
      return t.unsupportedUploadMimeType;
    case "missing_google_drive_env":
      return t.driveSyncNotConfigured;
    case "drive_uploaded_db_failed":
      return t.driveUploadedDbFailed;
    default:
      return t.uploadFailed;
  }
}

export function DriveUploadForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState("");
  const [status, setStatus] = useState<Status>({ type: "idle" });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input = fileInputRef.current;
    const file = input?.files?.[0];

    if (!file) {
      setStatus({ type: "error", message: t.invalidUploadFile });
      return;
    }

    // Client-side size pre-check (server enforces too).
    if (file.size > MAX_UPLOAD_BYTES) {
      setStatus({ type: "error", message: t.uploadTooLarge });
      return;
    }

    setStatus({ type: "uploading" });

    const body = new FormData();
    body.append("file", file);
    if (displayName.trim()) {
      body.append("name", displayName.trim());
    }

    let data: Record<string, unknown>;
    try {
      const res = await fetch("/admin/media/upload", {
        method: "POST",
        body,
      });
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      setStatus({ type: "error", message: t.uploadFailed });
      return;
    }

    if (!data.ok) {
      const code = typeof data.error === "string" ? data.error : undefined;
      setStatus({ type: "error", message: errorMessageForCode(code) });
      return;
    }

    setStatus({ type: "success" });
    setDisplayName("");
    if (input) input.value = "";
    router.refresh();
  }

  const isUploading = status.type === "uploading";

  return (
    <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4" dir="rtl">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-950">{t.uploadTitle}</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-600">
          {t.uploadDescription}
        </p>
        <p className="mt-1 text-xs text-zinc-500">{t.uploadAllowedTypes}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-zinc-500">
            {t.uploadFileLabel}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            disabled={isUploading}
            className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-emerald-600 disabled:opacity-60"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-zinc-500">
            {t.uploadNameLabel}
          </span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t.uploadNamePlaceholder}
            disabled={isUploading}
            className="w-full rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 disabled:opacity-60"
          />
        </label>

        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <button
            type="submit"
            disabled={isUploading}
            className="self-start rounded-md border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? t.uploading : t.uploadSubmit}
          </button>

          {status.type === "success" && (
            <p className="text-sm font-medium text-emerald-700">
              {t.uploadSuccess}
            </p>
          )}

          {status.type === "error" && (
            <p className="text-sm font-medium text-red-700">{status.message}</p>
          )}
        </div>
      </form>
    </section>
  );
}
