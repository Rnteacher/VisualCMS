"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

type SaveStatus = "idle" | "saving" | "success" | "error";

type SaveCurrentLayoutButtonProps = {
  pageId: string;
  layout: GridPageLayout;
};

export function SaveCurrentLayoutButton({
  pageId,
  layout,
}: SaveCurrentLayoutButtonProps) {
  const router = useRouter();
  const [status, setStatus] = useState<SaveStatus>("idle");

  async function saveCurrentLayout() {
    setStatus("saving");

    try {
      const response = await fetch(`/admin/pages/${pageId}/layout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ layout }),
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
    <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950">
            {he.admin.pages.detail.sections.technicalSave}
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {he.admin.pages.detail.technicalSaveNote}
          </p>
        </div>
        <button
          type="button"
          onClick={saveCurrentLayout}
          disabled={status === "saving"}
          className="rounded-md border border-zinc-900 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
        >
          {status === "saving"
            ? he.admin.pages.detail.technicalSaveSaving
            : he.admin.pages.detail.technicalSaveButton}
        </button>
      </div>
      {status === "success" ? (
        <p className="mt-3 text-sm font-medium text-emerald-700">
          {he.admin.pages.detail.technicalSaveSuccess}
        </p>
      ) : null}
      {status === "error" ? (
        <p className="mt-3 text-sm font-medium text-red-700">
          {he.admin.pages.detail.technicalSaveFailure}
        </p>
      ) : null}
    </div>
  );
}
