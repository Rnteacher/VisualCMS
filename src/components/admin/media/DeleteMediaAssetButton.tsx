"use client";

/**
 * DeleteMediaAssetButton — client component for removing a media asset from
 * the CMS registry.
 *
 * POSTs to /admin/media/[assetId]/delete and calls router.refresh() on
 * success so the server-rendered list re-fetches automatically.
 *
 * The Drive file is NOT deleted — only the local metadata row is removed.
 * The user is shown a browser confirm() dialog before the POST is sent.
 *
 * All Hebrew labels come from he.ts.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

const t = he.admin.media;

type DeleteStatus = "idle" | "deleting" | "error";

export function DeleteMediaAssetButton({ assetId }: { assetId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<DeleteStatus>("idle");

  async function handleClick() {
    // Show a synchronous confirm dialog before making the request.
    if (!window.confirm(t.deleteConfirm)) return;

    setStatus("deleting");

    try {
      const response = await fetch(`/admin/media/${assetId}/delete`, {
        method: "POST",
      });

      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setStatus("error");
        return;
      }

      // Refresh the server-rendered list; status reset is not needed because
      // the row will be gone after the refresh.
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={status === "deleting"}
        className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {status === "deleting" ? t.deletingAsset : t.deleteAsset}
      </button>
      {status === "error" ? (
        <span className="text-xs text-red-600">{t.deleteFailed}</span>
      ) : null}
    </span>
  );
}
