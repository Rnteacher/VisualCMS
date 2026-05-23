"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useId, useState } from "react";

type ColorTokenEditorProps = {
  initialColor: string;
  postUrl: string;
  requestKey: string;
  title: string;
  description: string;
  colorLabel: string;
  hexLabel: string;
  saveLabel: string;
  savingLabel: string;
  savedLabel: string;
  saveFailedLabel: string;
  invalidLabel: string;
  note?: string;
  pickerFallbackColor?: string;
  placeholder?: string;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type ColorTokenUpdateResult =
  | { ok: true }
  | { ok: false; error?: string };

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function expandHexColor(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!/^#[0-9a-f]{3}$/.test(normalized)) return normalized;

  const [, red, green, blue] = normalized;
  return `#${red}${red}${green}${green}${blue}${blue}`;
}

function initialPickerValue(value: string, fallback: string): string {
  return HEX_COLOR_PATTERN.test(value) ? expandHexColor(value) : fallback;
}

export function ColorTokenEditor({
  initialColor,
  postUrl,
  requestKey,
  title,
  description,
  colorLabel,
  hexLabel,
  saveLabel,
  savingLabel,
  savedLabel,
  saveFailedLabel,
  invalidLabel,
  note,
  pickerFallbackColor = "#000000",
  placeholder,
}: ColorTokenEditorProps) {
  const router = useRouter();
  const inputId = useId();
  const pickerId = `${inputId}-picker`;
  const hexId = `${inputId}-hex`;
  const [color, setColor] = useState(initialColor);
  const [pickerColor, setPickerColor] = useState(
    initialPickerValue(initialColor, pickerFallbackColor),
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch(postUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ [requestKey]: color }),
      });
      const result = (await response.json()) as ColorTokenUpdateResult;

      if (!response.ok || !result.ok) {
        const errorCode = result.ok ? undefined : result.error;
        setSaveState("error");
        setError(
          errorCode?.startsWith("invalid_") ? invalidLabel : saveFailedLabel,
        );
        return;
      }

      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(saveFailedLabel);
    }
  }

  function updateFromText(value: string) {
    setColor(value);
    setSaveState("idle");
    setError(null);

    if (HEX_COLOR_PATTERN.test(value)) {
      setPickerColor(expandHexColor(value));
    }
  }

  function updateFromPicker(value: string) {
    const normalized = value.toLowerCase();
    setPickerColor(normalized);
    setColor(normalized);
    setSaveState("idle");
    setError(null);
  }

  return (
    <form
      className="rounded-lg border border-zinc-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">{title}</h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">{description}</p>
        {note ? (
          <p className="mt-2 text-sm leading-7 text-zinc-500">{note}</p>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 sm:max-w-2xl sm:grid-cols-[auto_1fr] sm:items-end">
        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor={pickerId}
          >
            {colorLabel}
          </label>
          <input
            className="h-11 w-20 cursor-pointer rounded-md border border-zinc-300 bg-white p-1"
            id={pickerId}
            onChange={(event) => updateFromPicker(event.target.value)}
            type="color"
            value={pickerColor}
          />
        </div>

        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-semibold text-zinc-700"
            htmlFor={hexId}
          >
            {hexLabel}
          </label>
          <input
            className="rounded-md border border-zinc-300 px-3 py-2 text-left font-mono text-sm text-zinc-950 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            dir="ltr"
            id={hexId}
            onChange={(event) => updateFromText(event.target.value)}
            placeholder={placeholder}
            type="text"
            value={color}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          disabled={saveState === "saving"}
          type="submit"
        >
          {saveState === "saving" ? savingLabel : saveLabel}
        </button>

        {saveState === "saved" ? (
          <p className="text-sm font-medium text-emerald-700">{savedLabel}</p>
        ) : null}
        {saveState === "error" && error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : null}
      </div>
    </form>
  );
}
