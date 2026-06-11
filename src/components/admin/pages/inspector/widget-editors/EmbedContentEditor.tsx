"use client";

import type { EmbedWidgetProps } from "@/lib/grid-cms/schema";
import {
  EMBED_ASPECT_RATIOS,
  normalizeEmbedProps,
  parseEmbedUrl,
} from "@/lib/grid-cms/embed-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const embedT = he.admin.pages.detail.structuredEditor.widgetEditor.embed;

type Props = {
  props: EmbedWidgetProps;
  onChange: (next: Partial<EmbedWidgetProps>) => void;
};

export function EmbedContentEditor({ props, onChange }: Props) {
  const normalized = normalizeEmbedProps(props);
  const url = props.url ?? "";
  const parsed = url.trim() ? parseEmbedUrl(url) : null;
  const hasInvalidUrl = Boolean(url.trim()) && !parsed;

  function parseCurrentUrl() {
    const next = parseEmbedUrl(url);
    if (!next) return;
    onChange({
      provider: next.provider,
      videoId: next.videoId,
      url,
    });
  }

  function clearEmbed() {
    onChange({
      provider: undefined,
      videoId: "",
      url: "",
      title: "",
    });
  }

  const providerLabel =
    normalized.provider === "youtube"
      ? embedT.providerLabels.youtube
      : normalized.provider === "vimeo"
        ? embedT.providerLabels.vimeo
        : embedT.providerLabels.unknown;

  return (
    <div className="grid gap-3">
      <Field label={embedT.url}>
        <input
          dir="ltr"
          type="text"
          value={url}
          onChange={(event) => onChange({ url: event.target.value })}
          onBlur={parseCurrentUrl}
          className={inputClass}
          placeholder="https://www.youtube.com/watch?v=..."
        />
      </Field>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={parseCurrentUrl}
          className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {embedT.parseUrl}
        </button>
        <button
          type="button"
          onClick={clearEmbed}
          className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
        >
          {embedT.clear}
        </button>
      </div>

      <p className="text-xs leading-5 text-zinc-500">{embedT.supportNote}</p>
      {hasInvalidUrl ? (
        <p className="text-xs text-red-500">{embedT.invalidUrl}</p>
      ) : parsed || normalized.videoId ? (
        <p className="text-xs text-emerald-600">{embedT.parsed}</p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={embedT.provider}>
          <input
            type="text"
            value={providerLabel}
            readOnly
            className={`${inputClass} bg-zinc-50 text-zinc-500`}
          />
        </Field>

        <Field label={embedT.videoId}>
          <input
            dir="ltr"
            type="text"
            value={normalized.videoId ?? ""}
            readOnly
            className={`${inputClass} bg-zinc-50 font-mono text-zinc-500`}
          />
        </Field>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={embedT.title}>
          <input
            type="text"
            value={normalized.title ?? ""}
            onChange={(event) => onChange({ title: event.target.value })}
            className={inputClass}
          />
        </Field>

        <Field label={embedT.aspectRatio}>
          <select
            value={normalized.aspectRatio}
            onChange={(event) =>
              onChange({
                aspectRatio: event.target.value as EmbedWidgetProps["aspectRatio"],
              })
            }
            className={inputClass}
          >
            {EMBED_ASPECT_RATIOS.map((ratio) => (
              <option key={ratio} value={ratio}>
                {embedT.aspectRatioOptions[ratio]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-start gap-2 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.privacyEnhanced}
          disabled={normalized.provider === "vimeo"}
          onChange={(event) => onChange({ privacyEnhanced: event.target.checked })}
          className="mt-0.5"
        />
        <span>{embedT.privacyEnhanced}</span>
      </label>
    </div>
  );
}
