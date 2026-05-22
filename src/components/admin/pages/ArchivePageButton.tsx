"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type ArchiveStatus = "idle" | "archiving" | "success" | "error";

type Props = {
  pageId: string;
  currentStatus: string;
};

export function ArchivePageButton({ pageId, currentStatus }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<ArchiveStatus>("idle");
  const isArchived = currentStatus === "archived" || status === "success";
  const t = he.admin.pages.detail.archiveAction;

  async function handleArchive() {
    if (!window.confirm(t.confirmation)) {
      return;
    }

    setStatus("archiving");

    try {
      const response = await fetch(`/admin/pages/${pageId}/archive`, {
        method: "POST",
      });
      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setStatus("error");
        return;
      }

      setStatus("success");
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  return (
    <section
      dir="rtl"
      className="rounded-lg border border-red-200 bg-red-50 p-4"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-red-950">{t.title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-red-800">
            {t.note}
          </p>
        </div>

        <button
          type="button"
          onClick={handleArchive}
          disabled={isArchived || status === "archiving"}
          className="shrink-0 rounded-md border border-red-700 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300 disabled:text-white"
        >
          {status === "archiving"
            ? t.archiving
            : isArchived
              ? t.alreadyArchived
              : t.archive}
        </button>
      </div>

      {status === "success" ? (
        <p className="mt-2 text-sm font-medium text-red-800">
          {t.archiveSuccess}
        </p>
      ) : null}
      {status === "error" ? (
        <p className="mt-2 text-sm font-medium text-red-700">
          {t.archiveFailed}
        </p>
      ) : null}
      {isArchived ? (
        <p className="mt-2 text-sm font-medium text-red-800">{t.archived}</p>
      ) : null}
    </section>
  );
}
