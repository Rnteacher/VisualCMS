"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { he } from "@/lib/i18n/he";

type GridGapEditorProps = {
  initialGridGap: string;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type GridGapUpdateResult =
  | { ok: true }
  | { ok: false; error?: string };

const ERROR_MESSAGES: Record<string, string> = {
  invalid_grid_gap: he.admin.design.invalidGridGap,
};

export function GridGapEditor({ initialGridGap }: GridGapEditorProps) {
  const router = useRouter();
  const [gridGap, setGridGap] = useState(initialGridGap);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch("/admin/design/theme/grid-gap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ gridGap }),
      });
      const result = (await response.json()) as GridGapUpdateResult;

      if (!response.ok || !result.ok) {
        const errorCode = result.ok ? undefined : result.error;
        setSaveState("error");
        setError(
          errorCode && ERROR_MESSAGES[errorCode]
            ? ERROR_MESSAGES[errorCode]
            : he.admin.design.gridGapSaveFailed,
        );
        return;
      }

      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(he.admin.design.gridGapSaveFailed);
    }
  }

  return (
    <form
      className="rounded-lg border border-zinc-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">
          {he.admin.design.editGridGapTitle}
        </h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">
          {he.admin.design.editGridGapDescription}
        </p>
        <p className="mt-2 text-sm leading-7 text-zinc-500">
          {he.admin.design.gridGapAffectsPreview}
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:max-w-md">
        <label className="text-sm font-semibold text-zinc-700" htmlFor="gridGap">
          {he.admin.design.gridGapLabel}
        </label>
        <input
          className="rounded-md border border-zinc-300 px-3 py-2 text-left font-mono text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          dir="ltr"
          id="gridGap"
          onChange={(event) => {
            setGridGap(event.target.value);
            setSaveState("idle");
            setError(null);
          }}
          placeholder={he.admin.design.gridGapPlaceholder}
          type="text"
          value={gridGap}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          disabled={saveState === "saving"}
          type="submit"
        >
          {saveState === "saving"
            ? he.admin.design.savingGridGap
            : he.admin.design.saveGridGap}
        </button>

        {saveState === "saved" ? (
          <p className="text-sm font-medium text-emerald-700">
            {he.admin.design.gridGapSaved}
          </p>
        ) : null}
        {saveState === "error" && error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : null}
      </div>
    </form>
  );
}
