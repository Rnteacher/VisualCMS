"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

const t = he.admin.siteLayout;

export function DeactivateAssignmentButton({
  assignmentId,
}: {
  assignmentId: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleDeactivate() {
    setStatus("loading");
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/admin/site-layout/assignments/${encodeURIComponent(assignmentId)}/deactivate`,
        { method: "POST" },
      );
      const json = await res.json() as { ok: boolean; error?: string };
      if (json.ok) {
        setStatus("done");
        router.refresh();
      } else {
        setStatus("error");
        setErrorMsg(json.error ?? t.deactivateFailed);
      }
    } catch {
      setStatus("error");
      setErrorMsg(t.deactivateFailed);
    }
  }

  if (status === "done") {
    return (
      <span className="text-xs text-green-700">{t.deactivateSuccess}</span>
    );
  }

  return (
    <span>
      <button
        onClick={handleDeactivate}
        disabled={status === "loading"}
        className="rounded bg-red-50 border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
      >
        {status === "loading" ? t.deactivating : t.deactivateButton}
      </button>
      {status === "error" && errorMsg && (
        <span className="ml-2 text-xs text-red-600">{errorMsg}</span>
      )}
    </span>
  );
}
