"use client";

/**
 * WidgetPropsEditor — form controls for editing one widget's props.
 *
 * Renders a type-specific set of inputs determined by `widget.type`.
 * All changes are forwarded to the `onChange` callback as partial prop
 * objects; no internal state is kept. The parent (StructuredLayoutEditor)
 * owns the layout state and calls `updateWidgetProps` to apply the change.
 *
 * No drag/drop, no placement editing, no free JSON editing.
 * All UI labels come from `he.ts`.
 */

import { useEffect, useRef, useState } from "react";
import type {
  CtaWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import {
  buildDriveThumbnailUrl,
  parseDriveFileId,
} from "@/lib/media/drive-url";
import { he } from "@/lib/i18n/he";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";

// ---------------------------------------------------------------------------
// Shorthand alias — keeps lines short below
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.structuredEditor.widgetEditor;
const mediaT = he.admin.media;

// ---------------------------------------------------------------------------
// Shared field wrapper
// ---------------------------------------------------------------------------

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------------------
// Shared input/select styles
// ---------------------------------------------------------------------------

const inputClass =
  "w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

const textareaClass = inputClass + " min-h-[5rem] resize-y";

// ---------------------------------------------------------------------------
// Shared preview state type — used by HeroForm and ImageForm
// ---------------------------------------------------------------------------

type WidgetPreviewStatus = "empty" | "loading" | "loaded" | "error";

function buildAdminMediaThumbnailUrl(assetId: string) {
  return `/admin/media/${encodeURIComponent(assetId)}/thumbnail`;
}

function getInspectorPreviewSrc(
  rawUrl: string,
  thumbnailSize: number,
  mediaAssetId?: string | null,
) {
  if (mediaAssetId) {
    return {
      driveFileId: null,
      previewSrc: buildAdminMediaThumbnailUrl(mediaAssetId),
    };
  }

  const driveFileId = parseDriveFileId(rawUrl);
  return {
    driveFileId,
    previewSrc: driveFileId
      ? buildDriveThumbnailUrl(driveFileId, thumbnailSize)
      : rawUrl,
  };
}

function DriveDetectedHint() {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-medium text-sky-700">
        {t.driveFileDetected}
      </span>
      <span className="text-zinc-500">{t.driveThumbnailPreviewNote}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Href usability hint helper
// ---------------------------------------------------------------------------

/**
 * Prefixes that are considered valid href values.
 * Everything else (e.g. "example.com", "page", "www.…") triggers a warning.
 */
const ALLOWED_HREF_PREFIXES = [
  "http://",
  "https://",
  "/",
  "#",
  "mailto:",
] as const;

/**
 * Returns true when `value` is non-empty and does not start with any of the
 * allowed href prefixes. Does NOT block saving — it is a hint only.
 */
function shouldShowHrefWarning(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !ALLOWED_HREF_PREFIXES.some((prefix) => trimmed.startsWith(prefix))
  );
}

/**
 * Returns true when `value` already starts with one of the allowed href
 * prefixes.
 */
function hasAllowedHrefPrefix(value: string): boolean {
  return ALLOWED_HREF_PREFIXES.some((prefix) => value.trim().startsWith(prefix));
}

/**
 * Applies `prefix` to `value`:
 *   - Empty value      → return `prefix` directly.
 *   - Already prefixed → return the trimmed value unchanged (no double-prefix).
 *   - No prefix yet    → return `prefix + trimmed` (prepend to bare value).
 */
function applyHrefPrefix(value: string, prefix: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return prefix;
  if (hasAllowedHrefPrefix(trimmed)) return trimmed;
  return prefix + trimmed;
}

// ---------------------------------------------------------------------------
// Href prefix button row
// ---------------------------------------------------------------------------

const HREF_PREFIX_BUTTONS = [
  { prefix: "https://", labelKey: "https" as const },
  { prefix: "/", labelKey: "slash" as const },
  { prefix: "#", labelKey: "hash" as const },
  { prefix: "mailto:", labelKey: "mailto" as const },
];

/**
 * Row of small buttons that apply a URL prefix to an href field.
 * Pure — no internal state. Receives the current value and an onApply callback.
 */
function HrefPrefixButtons({
  value,
  onApply,
}: {
  value: string;
  onApply: (next: string) => void;
}) {
  const pfx = t.hrefPrefix;
  return (
    <div dir="ltr" className="flex flex-wrap items-center gap-1 pt-0.5">
      <span className="text-xs text-zinc-400">{pfx.label}</span>
      {HREF_PREFIX_BUTTONS.map(({ prefix, labelKey }) => (
        <button
          key={prefix}
          type="button"
          onClick={() => onApply(applyHrefPrefix(value, prefix))}
          className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-xs text-zinc-500 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
        >
          {pfx[labelKey]}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero form
// ---------------------------------------------------------------------------

function HeroForm({
  props,
  onChange,
}: {
  props: HeroWidgetProps;
  onChange: (next: Partial<HeroWidgetProps>) => void;
}) {
  const heroT = t.hero;
  const backgroundRawUrl = props.backgroundImageUrl ?? "";
  const backgroundPreview = getInspectorPreviewSrc(
    backgroundRawUrl,
    1200,
    props.backgroundMediaAssetId,
  );
  const backgroundPreviewSrc = backgroundPreview.previewSrc;

  // Preview state — reset whenever the effective preview source changes.
  const [previewStatus, setPreviewStatus] = useState<WidgetPreviewStatus>(
    backgroundPreviewSrc ? "loading" : "empty",
  );

  // Picker open/close state.
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setPreviewStatus(backgroundPreviewSrc ? "loading" : "empty");
  }, [backgroundPreviewSrc]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={heroT.heading}>
        <input
          type="text"
          value={props.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={heroT.subheading}>
        <input
          type="text"
          value={props.subheading}
          onChange={(e) => onChange({ subheading: e.target.value })}
          className={inputClass}
        />
      </Field>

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
        {/* Media asset picker — Phase 3B */}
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

        {/*
          Background image preview — inspector only, no effect on public renderer.

          Structure (DOM paint order = z-order within the same stacking context):
            1. <img>    — background, absolute, hidden until loaded
            2. overlay  — absolute black div, always visible for opacity feedback
            3. text box — relative, sits above overlay in paint order

          The overlay is shown even when no URL is set so the author can see
          the opacity value's visual effect against the neutral placeholder.
        */}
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

          {/* Opacity overlay — always rendered for live feedback */}
          <div
            className="absolute inset-0 bg-black"
            style={{ opacity: props.overlayOpacity }}
          />

          {/* Status text — painted above overlay by DOM order */}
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

      {/* Opacity field with live percentage readout */}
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

// ---------------------------------------------------------------------------
// RichText form
// ---------------------------------------------------------------------------

/** Snippet key union — matches `he.ts` richText.toolbar.snippets keys exactly. */
type SnippetKey = "heading" | "paragraph" | "bold" | "list" | "link";

function RichTextForm({
  props,
  onChange,
}: {
  props: RichTextWidgetProps;
  onChange: (next: Partial<RichTextWidgetProps>) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const tb = t.richText.toolbar;

  /**
   * Insert a snippet at the current cursor/selection inside the textarea.
   * Replaces the selected text if any, otherwise inserts at the caret.
   * Restores focus and positions the cursor after the inserted snippet.
   */
  function insertSnippet(snippet: string) {
    const el = textareaRef.current;

    if (!el) {
      // Fallback when the ref isn't attached yet: append at the end.
      onChange({ html: props.html + snippet });
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = props.html.slice(0, start);
    const after = props.html.slice(end);
    const nextHtml = before + snippet + after;
    const nextCursor = start + snippet.length;

    onChange({ html: nextHtml });

    // The textarea is a controlled input — React will update its value on the
    // next paint. Use rAF to set the cursor position after that update.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  }

  const toolbarButtons: { key: SnippetKey; label: string }[] = [
    { key: "heading", label: tb.heading },
    { key: "paragraph", label: tb.paragraph },
    { key: "bold", label: tb.bold },
    { key: "list", label: tb.list },
    { key: "link", label: tb.link },
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.richText.htmlNote}</p>

      {/* Helper toolbar — inserts HTML snippets at cursor position. */}
      <div dir="ltr" className="flex flex-wrap gap-1">
        {toolbarButtons.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => insertSnippet(tb.snippets[key])}
            className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
          >
            {label}
          </button>
        ))}
      </div>

      <Field label={t.richText.html}>
        <textarea
          ref={textareaRef}
          dir="ltr"
          value={props.html}
          onChange={(e) => onChange({ html: e.target.value })}
          className={textareaClass}
          spellCheck={false}
        />
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Image form
// ---------------------------------------------------------------------------

function ImageForm({
  props,
  onChange,
}: {
  props: ImageWidgetProps;
  onChange: (next: Partial<ImageWidgetProps>) => void;
}) {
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

  // Preview state — reset whenever the effective preview source changes.
  const [previewStatus, setPreviewStatus] = useState<WidgetPreviewStatus>(
    imagePreviewSrc ? "loading" : "empty",
  );

  // Picker open/close state.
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
        {/* Media asset picker — Phase 3B */}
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

        {/* Inline preview — inspector only, never affects the public renderer. */}
        {imagePreviewSrc ? (
          <div className="relative mt-2 flex h-[120px] items-center justify-center overflow-hidden rounded border border-zinc-200 bg-zinc-50">
            {/* The img is always mounted while src is non-empty so onLoad/onError
                fire correctly. Hidden until loaded to avoid showing a broken icon. */}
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
          onChange={(e) =>
            onChange({ caption: e.target.value || null })
          }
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// CTA form
// ---------------------------------------------------------------------------

/** Alignment class map — mirrors the public CtaWidget for inspector parity. */
const ctaAlignClasses: Record<CtaWidgetProps["align"], string> = {
  start: "items-start text-start",
  center: "items-center text-center",
  end: "items-end text-end",
};

function CtaForm({
  props,
  onChange,
}: {
  props: CtaWidgetProps;
  onChange: (next: Partial<CtaWidgetProps>) => void;
}) {
  const ctaT = t.cta;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={ctaT.heading}>
        <input
          type="text"
          value={props.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={ctaT.align}>
        <select
          value={props.align}
          onChange={(e) =>
            onChange({ align: e.target.value as CtaWidgetProps["align"] })
          }
          className={inputClass}
        >
          <option value="start">{ctaT.alignOptions.start}</option>
          <option value="center">{ctaT.alignOptions.center}</option>
          <option value="end">{ctaT.alignOptions.end}</option>
        </select>
      </Field>

      <div className="md:col-span-2">
        <Field label={ctaT.body}>
          <textarea
            value={props.body}
            onChange={(e) => onChange({ body: e.target.value })}
            className={textareaClass}
          />
        </Field>
      </div>

      <Field label={ctaT.buttonLabel}>
        <input
          type="text"
          value={props.buttonLabel}
          onChange={(e) => onChange({ buttonLabel: e.target.value })}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <Field label={ctaT.buttonHref}>
          <input
            dir="ltr"
            type="text"
            value={props.buttonHref}
            onChange={(e) => onChange({ buttonHref: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
        {shouldShowHrefWarning(props.buttonHref) ? (
          <p className="mt-0.5 text-xs text-amber-600">{t.hrefWarning}</p>
        ) : null}
        <HrefPrefixButtons
          value={props.buttonHref}
          onApply={(next) => onChange({ buttonHref: next })}
        />
      </div>

      {/*
        CTA preview — inspector only, no effect on public renderer.

        Mirrors the public CtaWidget layout (heading / body / button) and
        reflects the current align setting. Uses .cms-themed-button which has
        CSS fallback values in globals.css and renders acceptably without
        ThemeVariables. The button prevents navigation via preventDefault.
      */}
      <div className="md:col-span-2">
        <p className="mb-1.5 text-xs font-semibold text-zinc-500">
          {ctaT.previewTitle}
        </p>
        <div
          className={`flex flex-col rounded border border-zinc-200 bg-white p-4 ${
            ctaAlignClasses[props.align]
          }`}
        >
          <p className="text-sm font-bold text-zinc-900">
            {props.heading || ctaT.previewHeadingPlaceholder}
          </p>
          {props.body ? (
            <p className="mt-1.5 text-xs leading-5 text-zinc-500">
              {props.body}
            </p>
          ) : (
            <p className="mt-1.5 text-xs italic leading-5 text-zinc-300">
              {ctaT.previewBodyPlaceholder}
            </p>
          )}
          <a
            href={props.buttonHref || "#"}
            onClick={(e) => e.preventDefault()}
            className="cms-themed-button mt-3 inline-flex px-3 py-1.5 text-xs font-semibold"
          >
            {props.buttonLabel || ctaT.previewButtonPlaceholder}
          </a>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Public component
// ---------------------------------------------------------------------------

type Props = {
  widget: WidgetInstance;
  onChange: (nextProps: WidgetPartialProps) => void;
};

export function WidgetPropsEditor({ widget, onChange }: Props) {
  switch (widget.type) {
    case "hero":
      return (
        <HeroForm
          props={widget.props as HeroWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "richText":
      return (
        <RichTextForm
          props={widget.props as RichTextWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "image":
      return (
        <ImageForm
          props={widget.props as ImageWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "cta":
      return (
        <CtaForm
          props={widget.props as CtaWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    default:
      return null;
  }
}
