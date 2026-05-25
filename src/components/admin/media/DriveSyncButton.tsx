"use client";

/**
 * DriveSyncButton
 *
 * Minimal client component that triggers one page of Drive → media_assets
 * sync by POSTing to /admin/media/drive-sync and refreshing the page list
 * on success.
 *
 * No Drive credentials are sent or received.  The sync route reads credentials
 * server-side from env vars.
 *
 * Limitations (Phase 4D):
 *   - One page per click (up to 100 files by default).
 *   - No automatic pagination loop.
 *   - No background job.
 *   - If `nextPageToken` is returned, the user must click again to continue.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

const t = he.admin.media;

type SyncResult = {
  scanned: number;
  upserted: number;
  skipped: number;
  failed: number;
};

type Status =
  | { type: "idle" }
  | { type: "loading" }
  | { type: "success"; summary: SyncResult }
  | { type: "error"; message: string };

function formatSummary(s: SyncResult): string {
  return t.driveSyncSummary
    .replace("{scanned}", String(s.scanned))
    .replace("{upserted}", String(s.upserted))
    .replace("{skipped}", String(s.skipped))
    .replace("{failed}", String(s.failed));
}

export function DriveSyncButton() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ type: "idle" });

  async function handleSync() {
    setStatus({ type: "loading" });

    let data: Record<string, unknown>;
    try {
      const res = await fetch("/admin/media/drive-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      setStatus({ type: "error", message: t.driveSyncFailed });
      return;
    }

    if (!data.ok) {
      const errCode = typeof data.error === "string" ? data.error : "";
      const message =
        errCode === "missing_google_drive_env"
          ? t.driveSyncNotConfigured
          : t.driveSyncFailed;
      setStatus({ type: "error", message });
      return;
    }

    const summary: SyncResult = {
      scanned: typeof data.scanned === "number" ? data.scanned : 0,
      upserted: typeof data.upserted === "number" ? data.upserted : 0,
      skipped: typeof data.skipped === "number" ? data.skipped : 0,
      failed: typeof data.failed === "number" ? data.failed : 0,
    };

    setStatus({ type: "success", summary });
    router.refresh();
  }

  const isLoading = status.type === "loading";

  return (
    <div className="flex flex-col gap-2" dir="rtl">
      <button
        type="button"
        onClick={handleSync}
        disabled={isLoading}
        className="self-start rounded-md border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
      >
        {isLoading ? t.driveSyncing : t.driveSync}
      </button>

      {status.type === "success" && (
        <p className="text-sm text-emerald-700">
          {t.driveSyncSuccess} {formatSummary(status.summary)}
        </p>
      )}

      {status.type === "error" && (
        <p className="text-sm text-red-600">{status.message}</p>
      )}
    </div>
  );
}
