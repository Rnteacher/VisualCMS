"use client";

import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type {
  TestimonialAlign,
  TestimonialVariant,
  TestimonialWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  TESTIMONIAL_ALIGNS,
  TESTIMONIAL_VARIANTS,
  clearTestimonialImage,
  normalizeTestimonialProps,
  safeTestimonialUrl,
  setTestimonialField,
} from "@/lib/grid-cms/testimonial-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const tT = he.admin.pages.detail.structuredEditor.widgetEditor.testimonial;

type Props = {
  props: TestimonialWidgetProps;
  onChange: (next: Partial<TestimonialWidgetProps>) => void;
};

export function TestimonialContentEditor({ props, onChange }: Props) {
  const normalized = normalizeTestimonialProps(props);
  const [pickerOpen, setPickerOpen] = useState(false);
  const imageUrlInvalid =
    typeof normalized.imageUrl === "string" &&
    normalized.imageUrl.length > 0 &&
    !safeTestimonialUrl(normalized.imageUrl);

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{tT.description}</p>

      <Field label={tT.quoteLabel}>
        <textarea
          value={normalized.quote}
          onChange={(e) => onChange(setTestimonialField(normalized, { quote: e.target.value }))}
          className={textareaClass}
          dir="rtl"
          rows={3}
        />
      </Field>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={tT.authorNameLabel}>
          <input
            type="text"
            value={normalized.authorName ?? ""}
            onChange={(e) => onChange(setTestimonialField(normalized, { authorName: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label={tT.authorRoleLabel}>
          <input
            type="text"
            value={normalized.authorRole ?? ""}
            onChange={(e) => onChange(setTestimonialField(normalized, { authorRole: e.target.value }))}
            className={inputClass}
          />
        </Field>
      </div>

      {/* Avatar */}
      <Field label={tT.chooseImage}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="rounded border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {tT.chooseImage}
          </button>
          {normalized.mediaAssetId ? (
            <span className="text-xs font-medium text-sky-700">
              {tT.selectedAsset}{" "}
              <span dir="ltr" className="font-mono">
                {normalized.mediaAssetId}
              </span>
            </span>
          ) : null}
          {normalized.mediaAssetId || normalized.imageUrl ? (
            <button
              type="button"
              onClick={() => onChange(clearTestimonialImage(normalized))}
              className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              {tT.clearImage}
            </button>
          ) : null}
        </div>
      </Field>

      <Field label={tT.imageUrlLabel}>
        <input
          type="text"
          value={normalized.imageUrl ?? ""}
          onChange={(e) => onChange(setTestimonialField(normalized, { imageUrl: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="https://..."
        />
      </Field>
      {imageUrlInvalid ? (
        <p className="text-[10.5px] leading-4 text-amber-600">{tT.invalidUrlHint}</p>
      ) : null}

      {/* Options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={tT.variant}>
          <select
            value={normalized.variant}
            onChange={(e) =>
              onChange(setTestimonialField(normalized, { variant: e.target.value as TestimonialVariant }))
            }
            className={inputClass}
          >
            {TESTIMONIAL_VARIANTS.map((v) => (
              <option key={v} value={v}>
                {tT.variantOptions[v]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(setTestimonialField(normalized, { align: e.target.value as TestimonialAlign }))
            }
            className={inputClass}
          >
            {TESTIMONIAL_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {tT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
        <input
          type="checkbox"
          checked={normalized.showQuoteMark}
          onChange={(e) => onChange(setTestimonialField(normalized, { showQuoteMark: e.target.checked }))}
        />
        {tT.showQuoteMark}
      </label>

      {pickerOpen ? (
        <MediaAssetPickerModal
          kind="image"
          onSelect={(asset) => {
            onChange(setTestimonialField(normalized, { mediaAssetId: asset.id }));
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </div>
  );
}
