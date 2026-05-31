"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type Props = {
  entryId: string;
  /** Disable the button when the entry is already published. */
  alreadyPublished?: boolean;
};

/**
 * PublishEntryButton — client component that calls
 * `POST /admin/content-engine/entries/[entryId]/publish`
 * and refreshes the page on success.
 *
 * Phase 6AA: entry publish/status workflow.
 */
export function PublishEntryButton({ entryId, alreadyPublished }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePublish() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/admin/content-engine/entries/${entryId}/publish`,
        { method: "POST" },
      );
      const json = (await res.json()) as { ok: boolean };
      if (json.ok) {
        router.refresh();
      } else {
        setError(he.admin.contentEngine.publishFailed);
      }
    } catch {
      setError(he.admin.contentEngine.publishFailed);
    } finally {
      setLoading(false);
    }
  }

  const disabled = alreadyPublished || loading;

  return (
    <div>
      <button
        type="button"
        onClick={handlePublish}
        disabled={disabled}
        className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading
          ? he.admin.contentEngine.publishing
          : he.admin.contentEngine.publishAction}
      </button>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
