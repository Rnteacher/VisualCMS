"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import {
  ALLOWED_BUTTON_RADII,
  ALLOWED_BUTTON_STYLES,
  BUTTON_RADIUS_DISPLAY_NAMES,
  BUTTON_STYLE_DISPLAY_NAMES,
} from "@/lib/theme/button-options";
import { he } from "@/lib/i18n/he";

type ButtonTokensEditorProps = {
  initialButtonStyle: string;
  initialButtonRadius: string;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type ButtonTokensUpdateResult =
  | { ok: true }
  | { ok: false; error?: string };

const t = he.admin.design;

function safeStyleValue(value: string): string {
  return (ALLOWED_BUTTON_STYLES as readonly string[]).includes(value)
    ? value
    : ALLOWED_BUTTON_STYLES[0];
}

function safeRadiusValue(value: string): string {
  return (ALLOWED_BUTTON_RADII as readonly string[]).includes(value)
    ? value
    : ALLOWED_BUTTON_RADII[2]; // "0.375rem" — default
}

export function ButtonTokensEditor({
  initialButtonStyle,
  initialButtonRadius,
}: ButtonTokensEditorProps) {
  const router = useRouter();
  const [buttonStyle, setButtonStyle] = useState(
    safeStyleValue(initialButtonStyle),
  );
  const [buttonRadius, setButtonRadius] = useState(
    safeRadiusValue(initialButtonRadius),
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch("/admin/design/theme/button-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buttonStyle, buttonRadius }),
      });
      const result = (await response.json()) as ButtonTokensUpdateResult;

      if (!response.ok || !result.ok) {
        const errorCode = result.ok ? undefined : result.error;
        setSaveState("error");
        if (errorCode === "invalid_button_style") {
          setError(t.invalidButtonStyle);
        } else if (errorCode === "invalid_button_radius") {
          setError(t.invalidButtonRadius);
        } else {
          setError(t.buttonTokensSaveFailed);
        }
        return;
      }

      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(t.buttonTokensSaveFailed);
    }
  }

  return (
    <form
      className="rounded-lg border border-zinc-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">
          {t.editButtonTokensTitle}
        </h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">
          {t.editButtonTokensDescription}
        </p>
        <p className="mt-2 text-sm leading-7 text-zinc-500">
          {t.buttonTokensAffectPreview}
        </p>
      </div>

      <div className="mt-5 grid gap-5 sm:max-w-md">
        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor="buttonStyle"
          >
            {t.buttonStyleLabel}
          </label>
          <select
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            dir="ltr"
            id="buttonStyle"
            onChange={(event) => {
              setButtonStyle(event.target.value);
              setSaveState("idle");
              setError(null);
            }}
            value={buttonStyle}
          >
            {ALLOWED_BUTTON_STYLES.map((style) => (
              <option key={style} value={style}>
                {BUTTON_STYLE_DISPLAY_NAMES[style]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor="buttonRadius"
          >
            {t.buttonRadiusLabel}
          </label>
          <select
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            dir="ltr"
            id="buttonRadius"
            onChange={(event) => {
              setButtonRadius(event.target.value);
              setSaveState("idle");
              setError(null);
            }}
            value={buttonRadius}
          >
            {ALLOWED_BUTTON_RADII.map((radius) => (
              <option key={radius} value={radius}>
                {BUTTON_RADIUS_DISPLAY_NAMES[radius]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          disabled={saveState === "saving"}
          type="submit"
        >
          {saveState === "saving"
            ? t.savingButtonTokens
            : t.saveButtonTokens}
        </button>

        {saveState === "saved" ? (
          <p className="text-sm font-medium text-emerald-700">
            {t.buttonTokensSaved}
          </p>
        ) : null}
        {saveState === "error" && error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : null}
      </div>
    </form>
  );
}
