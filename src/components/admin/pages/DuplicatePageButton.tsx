"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type DuplicateStatus = "idle" | "duplicating" | "success" | "error";

type Props = {
  pageId: string;
};

export function DuplicatePageButton({ pageId }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<DuplicateStatus>("idle");
  const t = he.admin.pages.detail.duplicateAction;

  async function handleDuplicate() {
    if (!window.confirm(t.confirmation)) {
      return;
    }

    setStatus("duplicating");

    try {
      const response = await fetch(`/admin/pages/${pageId}/duplicate`, {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        pageId?: string;
      };

      if (!response.ok || !result.ok || !result.pageId) {
        setStatus("error");
        return;
      }

      setStatus("success");
      router.push(`/admin/pages/${result.pageId}`);
    } catch {
      setStatus("error");
    }
  }

  return (
    <section
      dir="rtl"
      className="rounded-lg border border-sky-200 bg-sky-50 p-4"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-sky-950">{t.title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-sky-800">
            {t.note}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDuplicate}
          disabled={status === "duplicating"}
          className="shrink-0 rounded-md border border-sky-700 bg-white px-4 py-2 text-sm font-medium text-sky-700 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300 disabled:text-white"
        >
          {status === "duplicating" ? t.duplicating : t.duplicate}
        </button>
      </div>

      {status === "success" ? (
        <p className="mt-2 text-sm font-medium text-sky-800">
          {t.duplicated}
        </p>
      ) : null}
      {status === "error" ? (
        <p className="mt-2 text-sm font-medium text-red-700">
          {t.duplicateFailed}
        </p>
      ) : null}
    </section>
  );
}
