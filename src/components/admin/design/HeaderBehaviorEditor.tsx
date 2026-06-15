"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { HEADER_BEHAVIORS, type HeaderBehavior } from "@/lib/theme";
import { he } from "@/lib/i18n/he";

type HeaderBehaviorEditorProps = {
  initialHeaderBehavior: HeaderBehavior;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type UpdateResult = { ok: true } | { ok: false; error?: string };

export function HeaderBehaviorEditor({
  initialHeaderBehavior,
}: HeaderBehaviorEditorProps) {
  const router = useRouter();
  const t = he.admin.design.headerBehavior;
  const [behavior, setBehavior] = useState<HeaderBehavior>(initialHeaderBehavior);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch("/admin/design/chrome/header-behavior", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headerBehavior: behavior }),
      });
      const result = (await response.json()) as UpdateResult;

      if (!response.ok || !result.ok) {
        setSaveState("error");
        setError(t.saveFailed);
        return;
      }

      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(t.saveFailed);
    }
  }

  return (
    <form
      className="rounded-lg border border-zinc-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">{t.title}</h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">{t.description}</p>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:max-w-md">
        <label
          className="text-sm font-semibold text-zinc-700"
          htmlFor="headerBehavior"
        >
          {t.label}
        </label>
        <select
          className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          id="headerBehavior"
          value={behavior}
          onChange={(event) => {
            setBehavior(event.target.value as HeaderBehavior);
            setSaveState("idle");
            setError(null);
          }}
        >
          {HEADER_BEHAVIORS.map((b) => (
            <option key={b} value={b}>
              {t.options[b]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          disabled={saveState === "saving"}
          type="submit"
        >
          {saveState === "saving" ? t.saving : t.save}
        </button>

        {saveState === "saved" ? (
          <p className="text-sm font-medium text-emerald-700">{t.saved}</p>
        ) : null}
        {saveState === "error" && error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : null}
      </div>
    </form>
  );
}
