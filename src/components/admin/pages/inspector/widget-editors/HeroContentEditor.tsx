"use client";

import { useEffect, useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type { HeroWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { DriveDetectedHint } from "../DriveDetectedHint";
import { Field } from "../Field";
import { HrefPrefixButtons } from "../HrefPrefixButtons";
import { inputClass } from "../field-styles";
import {
  getInspectorPreviewSrc,
  shouldShowHrefWarning,
} from "../inspector-helpers";
import type { WidgetPreviewStatus } from "../WidgetPreviewStatus";
import type { ActiveEntryContext } from "../bindings/WidgetPropBindingPanel";
import { HeadingBindingPanel } from "./HeadingBindingPanel";
import { SubheadingBindingPanel } from "./SubheadingBindingPanel";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;
const mediaT = he.admin.media;

type Props = {
  props: HeroWidgetProps;
  onChange: (next: Partial<HeroWidgetProps>) => void;
  /** pageId is required for the heading binding panel. Optional so the
   *  component can be rendered without binding support (e.g. outside the
   *  full-screen editor where pageId is unavailable). */
  pageId?: string;
  /** widgetId is required for the heading binding panel. Optional for the
   *  same reason as pageId. */
  widgetId?: string;
  /** pageSlug is passed to HeadingBindingPanel to construct the preview URL. */
  pageSlug?: string;
  /** Optional page-level active entry context. See WidgetPropBindingPanel. */
  activeEntryContext?: ActiveEntryContext;
};

export function HeroContentEditor({ props, onChange, pageId, widgetId, pageSlug, activeEntryContext }: Props) {
  const heroT = t.hero;
  const backgroundRawUrl = props.backgroundImageUrl ?? "";
  const backgroundPreview = getInspectorPreviewSrc(
    backgroundRawUrl,
    1200,
    props.backgroundMediaAssetId,
  );
  const backgroundPreviewSrc = backgroundPreview.previewSrc;

  const [previewStatus, setPreviewStatus] = useState<WidgetPreviewStatus>(
    backgroundPreviewSrc ? "loading" : "empty",
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setPreviewStatus(backgroundPreviewSrc ? "loading" : "empty");
  }, [backgroundPreviewSrc]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {/* Heading field + binding panel wrapped so they stay in one grid cell */}
      <div>
        <Field label={heroT.heading}>
          <input
            type="text"
            value={props.heading}
            onChange={(e) => onChange({ heading: e.target.value })}
            className={inputClass}
          />
        </Field>
        {pageId && widgetId ? (
          <HeadingBindingPanel
            pageId={pageId}
            widgetId={widgetId}
            pageSlug={pageSlug}
            activeEntryContext={activeEntryContext}
          />
        ) : null}
      </div>

      {/* Subheading field + binding panel wrapped so they stay in one grid cell */}
      <div>
        <Field label={heroT.subheading}>
          <input
            type="text"
            value={props.subheading}
            onChange={(e) => onChange({ subheading: e.target.value })}
            className={inputClass}
          />
        </Field>
        {pageId && widgetId ? (
          <SubheadingBindingPanel
            pageId={pageId}
            widgetId={widgetId}
            pageSlug={pageSlug}
            activeEntryContext={activeEntryContext}
          />
        ) : null}
      </div>

      <Field label={heroT.ctaLabel}>
        <input
          type="text"
          value={props.ctaLabel}
          onChange={(e) => onChange({ ctaLabel: e.target.value })}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <Field label={heroT.ctaHref}>
          <input
            dir="ltr"
            type="text"
            value={props.ctaHref}
            onChange={(e) => onChange({ ctaHref: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
        {shouldShowHrefWarning(props.ctaHref) ? (
          <p className="mt-0.5 text-xs text-amber-600">{t.hrefWarning}</p>
        ) : null}
        <HrefPrefixButtons
          value={props.ctaHref}
          onApply={(next) => onChange({ ctaHref: next })}
        />
      </div>

      <div className="md:col-span-2">
        <Field label={heroT.backgroundImageUrl}>
          <input
            dir="ltr"
            type="text"
            value={props.backgroundImageUrl ?? ""}
            onChange={(e) =>
              onChange({ backgroundImageUrl: e.target.value || null })
            }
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
          {props.backgroundMediaAssetId ? (
            <>
              <span className="text-xs font-medium text-sky-700">
                {mediaT.selectedAsset}{" "}
                <span dir="ltr" className="font-mono">
                  {props.backgroundMediaAssetId}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onChange({ backgroundMediaAssetId: null })}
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
              onChange({ backgroundMediaAssetId: asset.id });
              setPickerOpen(false);
            }}
            onClose={() => setPickerOpen(false)}
          />
        ) : null}
        {backgroundPreview.driveFileId ? <DriveDetectedHint /> : null}

        <div
          dir="ltr"
          className="relative mt-2 h-[140px] overflow-hidden rounded border border-zinc-200 bg-zinc-100"
        >
          {backgroundPreviewSrc ? (
            <img
              src={backgroundPreviewSrc}
              alt={heroT.backgroundPreviewAlt}
              onLoad={() => setPreviewStatus("loaded")}
              onError={() => setPreviewStatus("error")}
              className={`absolute inset-0 h-full w-full object-cover ${
                previewStatus === "loaded" ? "" : "hidden"
              }`}
            />
          ) : null}

          <div
            className="absolute inset-0 bg-black"
            style={{ opacity: props.overlayOpacity }}
          />

          <div className="relative flex h-full items-center justify-center">
            {!backgroundPreviewSrc ? (
              <span className="text-xs text-zinc-300">
                {heroT.backgroundPreviewEmpty}
              </span>
            ) : previewStatus === "loading" ? (
              <span className="text-xs text-zinc-300">
                {heroT.backgroundPreviewLoading}
              </span>
            ) : previewStatus === "error" ? (
              <span className="text-xs text-red-300">
                {heroT.backgroundPreviewError}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <Field label={heroT.overlayOpacity}>
        <div className="flex items-center gap-2" dir="ltr">
          <input
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={props.overlayOpacity}
            onChange={(e) =>
              onChange({ overlayOpacity: parseFloat(e.target.value) || 0 })
            }
            className={inputClass}
          />
          <span className="shrink-0 text-xs font-medium text-zinc-500">
            {Math.round(props.overlayOpacity * 100)}%
          </span>
        </div>
      </Field>
    </div>
  );
}
