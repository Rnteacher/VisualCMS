"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type PublishStatus = "idle" | "publishing" | "success" | "error";

type Props = {
  pageId: string;
  currentStatus: string;
};

export function PublishPageButton({ pageId, currentStatus }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<PublishStatus>("idle");
  const isPublished = currentStatus === "published" || status === "success";
  const t = he.admin.pages.detail.publishAction;

  async function handlePublish() {
    setStatus("publishing");

    try {
      const response = await fetch(`/admin/pages/${pageId}/publish`, {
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
      className="rounded-lg border border-emerald-200 bg-emerald-50 p-4"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-emerald-950">
            {t.title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-emerald-800">
            {t.note}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePublish}
          disabled={isPublished || status === "publishing"}
          className="shrink-0 rounded-md border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
        >
          {status === "publishing"
            ? t.publishing
            : isPublished
              ? t.alreadyPublished
              : t.publish}
        </button>
      </div>

      {status === "success" ? (
        <p className="mt-2 text-sm font-medium text-emerald-800">
          {t.publishSuccess}
        </p>
      ) : null}
      {status === "error" ? (
        <p className="mt-2 text-sm font-medium text-red-700">
          {t.publishFailed}
        </p>
      ) : null}
      {isPublished ? (
        <p className="mt-2 text-sm font-medium text-emerald-800">
          {t.published}
        </p>
      ) : null}
    </section>
  );
}
