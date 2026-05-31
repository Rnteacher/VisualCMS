"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type Props = {
  entryId: string;
  /** Disable the button when the entry is already archived. */
  alreadyArchived?: boolean;
};

/**
 * ArchiveEntryButton — client component that calls
 * `POST /admin/content-engine/entries/[entryId]/archive`
 * and refreshes the page on success.
 *
 * Archived entries are hidden from public single routes.
 * They remain visible in admin and can still be edited.
 * There is no unarchive action in Phase 6AA.
 *
 * Phase 6AA: entry publish/status workflow.
 */
export function ArchiveEntryButton({ entryId, alreadyArchived }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleArchive() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/admin/content-engine/entries/${entryId}/archive`,
        { method: "POST" },
      );
      const json = (await res.json()) as { ok: boolean };
      if (json.ok) {
        router.refresh();
      } else {
        setError(he.admin.contentEngine.archiveFailed);
      }
    } catch {
      setError(he.admin.contentEngine.archiveFailed);
    } finally {
      setLoading(false);
    }
  }

  const disabled = alreadyArchived || loading;

  return (
    <div>
      <button
        type="button"
        onClick={handleArchive}
        disabled={disabled}
        className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading
          ? he.admin.contentEngine.archiving
          : he.admin.contentEngine.archiveAction}
      </button>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
