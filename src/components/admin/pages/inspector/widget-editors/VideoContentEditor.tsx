"use client";

import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type { VideoWidgetProps } from "@/lib/grid-cms/schema";
import {
  VIDEO_ASPECT_RATIOS,
  isSafeVideoUrl,
  normalizeVideoProps,
} from "@/lib/grid-cms/embed-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const videoT = he.admin.pages.detail.structuredEditor.widgetEditor.video;

type Props = {
  props: VideoWidgetProps;
  onChange: (next: Partial<VideoWidgetProps>) => void;
};

export function VideoContentEditor({ props, onChange }: Props) {
  const normalized = normalizeVideoProps(props);
  const [videoPickerOpen, setVideoPickerOpen] = useState(false);
  const [posterPickerOpen, setPosterPickerOpen] = useState(false);
  const rawSrc = props.src ?? "";
  const rawPoster = props.posterUrl ?? "";
  const hasInvalidSrc = Boolean(rawSrc.trim()) && !isSafeVideoUrl(rawSrc);
  const hasInvalidPoster = Boolean(rawPoster.trim()) && !isSafeVideoUrl(rawPoster);

  function setAutoplay(autoplay: boolean) {
    onChange(autoplay ? { autoplay, muted: true } : { autoplay });
  }

  function setBooleanProp(
    key: "controls" | "muted" | "loop" | "playsInline",
    checked: boolean,
  ) {
    onChange({ [key]: checked } as Partial<VideoWidgetProps>);
  }

  return (
    <div className="grid gap-3">
      <Field label={videoT.src}>
        <input
          dir="ltr"
          type="text"
          value={rawSrc}
          onChange={(event) => onChange({ src: event.target.value })}
          className={inputClass}
          placeholder="https://..."
        />
      </Field>
      <p className="text-[11px] leading-4 text-indigo-600">{videoT.providerHint}</p>
      {hasInvalidSrc ? (
        <p className="text-xs text-red-500">{videoT.invalidUrl}</p>
      ) : (
        <p className="text-xs leading-5 text-zinc-500">{videoT.safeUrlHelper}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setVideoPickerOpen(true)}
          className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {videoT.chooseVideoMedia}
        </button>
        {normalized.mediaAssetId ? (
          <>
            <span className="text-xs font-medium text-sky-700">
              {videoT.selectedVideoAsset}{" "}
              <span dir="ltr" className="font-mono">
                {normalized.mediaAssetId}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onChange({ mediaAssetId: null })}
              className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              {videoT.clearSource}
            </button>
          </>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={videoT.title}>
          <input
            type="text"
            value={normalized.title ?? ""}
            onChange={(event) => onChange({ title: event.target.value })}
            className={inputClass}
          />
        </Field>

        <Field label={videoT.aspectRatio}>
          <select
            value={normalized.aspectRatio}
            onChange={(event) =>
              onChange({
                aspectRatio: event.target.value as VideoWidgetProps["aspectRatio"],
              })
            }
            className={inputClass}
          >
            {VIDEO_ASPECT_RATIOS.map((ratio) => (
              <option key={ratio} value={ratio}>
                {videoT.aspectRatioOptions[ratio]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label={videoT.posterUrl}>
        <input
          dir="ltr"
          type="text"
          value={rawPoster}
          onChange={(event) => onChange({ posterUrl: event.target.value })}
          className={inputClass}
          placeholder="https://..."
        />
      </Field>
      {hasInvalidPoster ? (
        <p className="text-xs text-red-500">{videoT.invalidUrl}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPosterPickerOpen(true)}
          className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {videoT.choosePosterImage}
        </button>
        {normalized.posterMediaAssetId ? (
          <>
            <span className="text-xs font-medium text-sky-700">
              {videoT.selectedPosterAsset}{" "}
              <span dir="ltr" className="font-mono">
                {normalized.posterMediaAssetId}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onChange({ posterMediaAssetId: null })}
              className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              {videoT.clearPoster}
            </button>
          </>
        ) : null}
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        {([
          ["controls", videoT.controls, normalized.controls],
          ["muted", videoT.muted, normalized.muted],
          ["loop", videoT.loop, normalized.loop],
          ["playsInline", videoT.playsInline, normalized.playsInline],
        ] as const).map(([key, label, checked]) => (
          <label
            key={key as string}
            className="flex items-center gap-2 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-700"
          >
            <input
              type="checkbox"
              checked={Boolean(checked)}
              onChange={(event) => setBooleanProp(key, event.target.checked)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <label className="flex items-start gap-2 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.autoplay}
          onChange={(event) => setAutoplay(event.target.checked)}
          className="mt-0.5"
        />
        <span>
          <span className="block font-semibold">{videoT.autoplay}</span>
          <span className="text-zinc-500">{videoT.autoplayMutedHelper}</span>
        </span>
      </label>

      {videoPickerOpen ? (
        <MediaAssetPickerModal
          kind="video"
          onSelect={(asset) => {
            onChange({ mediaAssetId: asset.id });
            setVideoPickerOpen(false);
          }}
          onClose={() => setVideoPickerOpen(false)}
        />
      ) : null}

      {posterPickerOpen ? (
        <MediaAssetPickerModal
          kind="image"
          onSelect={(asset) => {
            onChange({ posterMediaAssetId: asset.id });
            setPosterPickerOpen(false);
          }}
          onClose={() => setPosterPickerOpen(false)}
        />
      ) : null}
    </div>
  );
}
