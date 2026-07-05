"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type PublishStatus = "idle" | "publishing" | "success" | "error";

type Props = {
  pageId: string;
  currentStatus: string;
  /** Absolute visitor URL for this page (base + public path). */
  liveUrl: string;
};

export function PublishPageButton({ pageId, currentStatus, liveUrl }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<PublishStatus>("idle");
  const [copied, setCopied] = useState(false);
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

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the URL is still shown for manual copy */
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
        <div className="mt-3 rounded-md border border-emerald-200 bg-white p-3">
          <p className="text-xs font-semibold text-emerald-700">
            {t.liveUrlLabel}
          </p>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code
              dir="ltr"
              className="min-w-0 flex-1 truncate rounded bg-emerald-50 px-2 py-1.5 text-xs text-emerald-900"
              title={liveUrl}
            >
              {liveUrl}
            </code>
            <div className="flex shrink-0 gap-2">
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-600"
              >
                {t.openLive}
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50"
              >
                {copied ? t.copied : t.copy}
              </button>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-emerald-700">
            {t.deferredNote}
          </p>
        </div>
      ) : null}
    </section>
  );
}
