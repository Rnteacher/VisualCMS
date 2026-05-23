"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import {
  ALLOWED_THEME_FONT_FAMILIES,
  FONT_FAMILY_DISPLAY_NAMES,
} from "@/lib/theme/font-options";
import { he } from "@/lib/i18n/he";

type TypographyFontsEditorProps = {
  initialHeadingFontFamily: string;
  initialBodyFontFamily: string;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type TypographyFontsUpdateResult =
  | { ok: true }
  | { ok: false; error?: string };

const t = he.admin.design;

function isFontOption(value: string): boolean {
  return (ALLOWED_THEME_FONT_FAMILIES as readonly string[]).includes(value);
}

function safeFontValue(value: string): string {
  return isFontOption(value) ? value : ALLOWED_THEME_FONT_FAMILIES[0];
}

export function TypographyFontsEditor({
  initialHeadingFontFamily,
  initialBodyFontFamily,
}: TypographyFontsEditorProps) {
  const router = useRouter();
  const [headingFont, setHeadingFont] = useState(
    safeFontValue(initialHeadingFontFamily),
  );
  const [bodyFont, setBodyFont] = useState(
    safeFontValue(initialBodyFontFamily),
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch(
        "/admin/design/theme/typography-fonts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            headingFontFamily: headingFont,
            bodyFontFamily: bodyFont,
          }),
        },
      );
      const result = (await response.json()) as TypographyFontsUpdateResult;

      if (!response.ok || !result.ok) {
        const errorCode = result.ok ? undefined : result.error;
        setSaveState("error");
        setError(
          errorCode === "invalid_font_family"
            ? t.invalidTypographyFontFamily
            : t.typographyFontsSaveFailed,
        );
        return;
      }

      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(t.typographyFontsSaveFailed);
    }
  }

  return (
    <form
      className="rounded-lg border border-zinc-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">
          {t.editTypographyFontsTitle}
        </h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">
          {t.editTypographyFontsDescription}
        </p>
        <p className="mt-2 text-sm leading-7 text-zinc-500">
          {t.typographyFontsAffectPreview}
        </p>
        <p className="mt-1 text-sm leading-7 text-zinc-400">
          {t.controlledFontChoicesNote}
        </p>
      </div>

      <div className="mt-5 grid gap-5 sm:max-w-md">
        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor="headingFontFamily"
          >
            {t.headingFontFamilyLabel}
          </label>
          <select
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            dir="ltr"
            id="headingFontFamily"
            onChange={(event) => {
              setHeadingFont(event.target.value);
              setSaveState("idle");
              setError(null);
            }}
            value={headingFont}
          >
            {ALLOWED_THEME_FONT_FAMILIES.map((fontFamily) => (
              <option key={fontFamily} value={fontFamily}>
                {FONT_FAMILY_DISPLAY_NAMES[fontFamily]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor="bodyFontFamily"
          >
            {t.bodyFontFamilyLabel}
          </label>
          <select
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            dir="ltr"
            id="bodyFontFamily"
            onChange={(event) => {
              setBodyFont(event.target.value);
              setSaveState("idle");
              setError(null);
            }}
            value={bodyFont}
          >
            {ALLOWED_THEME_FONT_FAMILIES.map((fontFamily) => (
              <option key={fontFamily} value={fontFamily}>
                {FONT_FAMILY_DISPLAY_NAMES[fontFamily]}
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
            ? t.savingTypographyFonts
            : t.saveTypographyFonts}
        </button>

        {saveState === "saved" ? (
          <p className="text-sm font-medium text-emerald-700">
            {t.typographyFontsSaved}
          </p>
        ) : null}
        {saveState === "error" && error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : null}
      </div>
    </form>
  );
}
