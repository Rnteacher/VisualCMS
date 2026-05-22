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

import type {
  CtaWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Shorthand alias — keeps lines short below
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.structuredEditor.widgetEditor;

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
// Hero form
// ---------------------------------------------------------------------------

function HeroForm({
  props,
  onChange,
}: {
  props: HeroWidgetProps;
  onChange: (next: Partial<HeroWidgetProps>) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={t.hero.heading}>
        <input
          type="text"
          value={props.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.hero.subheading}>
        <input
          type="text"
          value={props.subheading}
          onChange={(e) => onChange({ subheading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.hero.ctaLabel}>
        <input
          type="text"
          value={props.ctaLabel}
          onChange={(e) => onChange({ ctaLabel: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.hero.ctaHref}>
        <input
          dir="ltr"
          type="text"
          value={props.ctaHref}
          onChange={(e) => onChange({ ctaHref: e.target.value })}
          className={inputClass}
          placeholder="https://..."
        />
      </Field>

      <div className="md:col-span-2">
        <Field label={t.hero.backgroundImageUrl}>
          <input
            dir="ltr"
            type="text"
            value={props.backgroundImageUrl ?? ""}
            onChange={(e) =>
              onChange({
                backgroundImageUrl: e.target.value || null,
              })
            }
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
      </div>

      <Field label={t.hero.overlayOpacity}>
        <input
          dir="ltr"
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
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------------------
// RichText form
// ---------------------------------------------------------------------------

function RichTextForm({
  props,
  onChange,
}: {
  props: RichTextWidgetProps;
  onChange: (next: Partial<RichTextWidgetProps>) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-5 text-zinc-500">{t.richText.htmlNote}</p>
      <Field label={t.richText.html}>
        <textarea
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
  const arOptions = he.admin.pages.detail.structuredEditor.widgetEditor.image
    .aspectRatioOptions;
  const ofOptions = he.admin.pages.detail.structuredEditor.widgetEditor.image
    .objectFitOptions;

  const aspectRatioValues: ImageWidgetProps["aspectRatio"][] = [
    "auto",
    "1/1",
    "4/3",
    "16/9",
    "3/2",
  ];

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <Field label={t.image.src}>
          <input
            dir="ltr"
            type="text"
            value={props.src}
            onChange={(e) => onChange({ src: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
      </div>

      <Field label={t.image.alt}>
        <input
          type="text"
          value={props.alt}
          onChange={(e) => onChange({ alt: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.image.caption}>
        <input
          type="text"
          value={props.caption ?? ""}
          onChange={(e) =>
            onChange({ caption: e.target.value || null })
          }
          className={inputClass}
        />
      </Field>

      <Field label={t.image.aspectRatio}>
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

      <Field label={t.image.objectFit}>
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

function CtaForm({
  props,
  onChange,
}: {
  props: CtaWidgetProps;
  onChange: (next: Partial<CtaWidgetProps>) => void;
}) {
  const alignOptions =
    he.admin.pages.detail.structuredEditor.widgetEditor.cta.alignOptions;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={t.cta.heading}>
        <input
          type="text"
          value={props.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.cta.align}>
        <select
          value={props.align}
          onChange={(e) =>
            onChange({ align: e.target.value as CtaWidgetProps["align"] })
          }
          className={inputClass}
        >
          <option value="start">{alignOptions.start}</option>
          <option value="center">{alignOptions.center}</option>
          <option value="end">{alignOptions.end}</option>
        </select>
      </Field>

      <div className="md:col-span-2">
        <Field label={t.cta.body}>
          <textarea
            value={props.body}
            onChange={(e) => onChange({ body: e.target.value })}
            className={textareaClass}
          />
        </Field>
      </div>

      <Field label={t.cta.buttonLabel}>
        <input
          type="text"
          value={props.buttonLabel}
          onChange={(e) => onChange({ buttonLabel: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={t.cta.buttonHref}>
        <input
          dir="ltr"
          type="text"
          value={props.buttonHref}
          onChange={(e) => onChange({ buttonHref: e.target.value })}
          className={inputClass}
          placeholder="https://..."
        />
      </Field>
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
