"use client";

import { useEffect, useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type { ImageWidgetProps } from "@/lib/grid-cms/schema";
import {
  IMAGE_RADIUS_TOKENS,
  normalizeImageRadius,
  setImageDisplay,
} from "@/lib/grid-cms/image-utils";
import { he } from "@/lib/i18n/he";
import { DriveDetectedHint } from "../DriveDetectedHint";
import { Field } from "../Field";
import { inputClass } from "../field-styles";
import { getInspectorPreviewSrc } from "../inspector-helpers";
import type { WidgetPreviewStatus } from "../WidgetPreviewStatus";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;
const mediaT = he.admin.media;

type Props = {
  props: ImageWidgetProps;
  onChange: (next: Partial<ImageWidgetProps>) => void;
};

export function ImageContentEditor({ props, onChange }: Props) {
  const imgT = t.image;
  const arOptions = imgT.aspectRatioOptions;
  const ofOptions = imgT.objectFitOptions;
  const imagePreview = getInspectorPreviewSrc(
    props.src,
    800,
    props.mediaAssetId,
  );
  const imagePreviewSrc = imagePreview.previewSrc;

  const aspectRatioValues: ImageWidgetProps["aspectRatio"][] = [
    "auto",
    "1/1",
    "4/3",
    "16/9",
    "3/2",
  ];

  const [previewStatus, setPreviewStatus] = useState<WidgetPreviewStatus>(
    imagePreviewSrc ? "loading" : "empty",
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setPreviewStatus(imagePreviewSrc ? "loading" : "empty");
  }, [imagePreviewSrc]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <Field label={imgT.src}>
          <input
            dir="ltr"
            type="text"
            value={props.src}
            onChange={(e) => onChange({ src: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {mediaT.chooseFromLibrary}
          </button>
          {props.mediaAssetId ? (
            <>
              <span className="text-xs font-medium text-sky-700">
                {mediaT.selectedAsset}{" "}
                <span dir="ltr" className="font-mono">
                  {props.mediaAssetId}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onChange({ mediaAssetId: null })}
                className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                {mediaT.clearSelectedAsset}
              </button>
            </>
          ) : null}
        </div>
        {pickerOpen ? (
          <MediaAssetPickerModal
            kind="image"
            onSelect={(asset) => {
              onChange({ mediaAssetId: asset.id });
              setPickerOpen(false);
            }}
            onClose={() => setPickerOpen(false)}
          />
        ) : null}
        {imagePreview.driveFileId ? <DriveDetectedHint /> : null}

        {imagePreviewSrc ? (
          <div className="relative mt-2 flex h-[120px] items-center justify-center overflow-hidden rounded border border-zinc-200 bg-zinc-50">
            <img
              src={imagePreviewSrc}
              alt={imgT.previewAlt}
              onLoad={() => setPreviewStatus("loaded")}
              onError={() => setPreviewStatus("error")}
              className={`max-h-full max-w-full object-contain ${
                previewStatus === "loaded" ? "" : "hidden"
              }`}
            />
            {previewStatus === "loading" ? (
              <span className="text-xs text-zinc-400">{imgT.previewLoading}</span>
            ) : null}
            {previewStatus === "error" ? (
              <span className="text-xs text-red-500">{imgT.previewError}</span>
            ) : null}
          </div>
        ) : (
          <div className="mt-2 flex h-[120px] items-center justify-center rounded border border-dashed border-zinc-300 bg-zinc-50">
            <span className="text-xs text-zinc-400">{imgT.previewEmpty}</span>
          </div>
        )}
      </div>

      <Field label={imgT.alt}>
        <input
          type="text"
          value={props.alt}
          onChange={(e) => onChange({ alt: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={imgT.caption}>
        <input
          type="text"
          value={props.caption ?? ""}
          onChange={(e) => onChange({ caption: e.target.value || null })}
          className={inputClass}
        />
      </Field>

      <Field label={imgT.aspectRatio}>
        <select
          value={props.aspectRatio}
          onChange={(e) =>
            onChange({
              aspectRatio: e.target.value as ImageWidgetProps["aspectRatio"],
            })
          }
          className={inputClass}
        >
          {aspectRatioValues.map((v) => (
            <option key={v} value={v}>
              {arOptions[v]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={imgT.objectFit}>
        <select
          value={props.objectFit}
          onChange={(e) =>
            onChange({
              objectFit: e.target.value as ImageWidgetProps["objectFit"],
            })
          }
          className={inputClass}
        >
          <option value="cover">{ofOptions.cover}</option>
          <option value="contain">{ofOptions.contain}</option>
        </select>
      </Field>

      <Field label={imgT.rounded}>
        <select
          value={normalizeImageRadius(props.rounded)}
          onChange={(e) =>
            onChange(setImageDisplay(props, { rounded: e.target.value as ImageWidgetProps["rounded"] }))
          }
          className={inputClass}
        >
          {IMAGE_RADIUS_TOKENS.map((r) => (
            <option key={r} value={r}>
              {imgT.roundedOptions[r]}
            </option>
          ))}
        </select>
      </Field>

      {props.objectFit === "cover" ? (
        <div className="md:col-span-2 grid grid-cols-2 gap-2 rounded-md border border-gray-200 bg-gray-50 p-2">
          <Field label={imgT.focalX}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={props.focalX ?? 50}
              onChange={(e) =>
                onChange(setImageDisplay(props, { focalX: Number.parseInt(e.target.value, 10) }))
              }
              className="w-full"
            />
          </Field>
          <Field label={imgT.focalY}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={props.focalY ?? 50}
              onChange={(e) =>
                onChange(setImageDisplay(props, { focalY: Number.parseInt(e.target.value, 10) }))
              }
              className="w-full"
            />
          </Field>
          <p className="col-span-2 text-[10.5px] leading-4 text-slate-400">
            {imgT.focalHint}
          </p>
        </div>
      ) : null}
    </div>
  );
}
