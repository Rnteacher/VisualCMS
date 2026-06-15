"use client";

import type { HeadingRotateMode, HeadingWidgetProps } from "@/lib/grid-cms/schema";
import { setHeadingOptions } from "@/lib/grid-cms/heading-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.heading;

const HEADING_LEVELS: HeadingWidgetProps["level"][] = ["h1", "h2", "h3", "h4"];

type Props = {
  props: HeadingWidgetProps;
  onChange: (next: Partial<HeadingWidgetProps>) => void;
};

export function HeadingContentEditor({ props, onChange }: Props) {
  const rotate = props.rotate;
  const rotateText = rotate?.words.join("\n") ?? "";

  function handleRotateWords(value: string) {
    const words = value
      .split("\n")
      .map((w) => w.trim())
      .filter(Boolean);
    onChange(
      setHeadingOptions(props, {
        rotate: words.length > 0 ? { words, mode: rotate?.mode ?? "fade" } : undefined,
      }),
    );
  }

  function handleRotateMode(mode: HeadingRotateMode) {
    if (!rotate) return;
    onChange(setHeadingOptions(props, { rotate: { words: rotate.words, mode } }));
  }

  return (
    <div className="grid gap-3">
      <Field label={t.eyebrow}>
        <input
          type="text"
          value={props.eyebrow ?? ""}
          onChange={(e) => onChange(setHeadingOptions(props, { eyebrow: e.target.value }))}
          className={inputClass}
        />
      </Field>

      <Field label={t.text}>
        <textarea
          value={props.text}
          onChange={(e) => onChange({ text: e.target.value })}
          className={textareaClass}
          rows={2}
        />
      </Field>

      <Field label={t.highlight}>
        <input
          type="text"
          value={props.highlight ?? ""}
          onChange={(e) => onChange(setHeadingOptions(props, { highlight: e.target.value }))}
          className={inputClass}
        />
      </Field>

      <Field label={t.subtitle}>
        <textarea
          value={props.subtitle ?? ""}
          onChange={(e) => onChange(setHeadingOptions(props, { subtitle: e.target.value }))}
          className={textareaClass}
          rows={2}
        />
      </Field>

      <Field label={t.level}>
        <select
          value={props.level}
          onChange={(e) =>
            onChange({ level: e.target.value as HeadingWidgetProps["level"] })
          }
          className={inputClass}
        >
          {HEADING_LEVELS.map((level) => (
            <option key={level} value={level}>
              {t.levelOptions[level]}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-2 rounded-md border border-gray-200 bg-gray-50 p-2">
        <Field label={t.rotateWords}>
          <textarea
            value={rotateText}
            onChange={(e) => handleRotateWords(e.target.value)}
            className={textareaClass}
            rows={3}
            placeholder={t.rotateWordsPlaceholder}
          />
        </Field>
        {rotate ? (
          <Field label={t.rotateMode}>
            <select
              value={rotate.mode ?? "fade"}
              onChange={(e) => handleRotateMode(e.target.value as HeadingRotateMode)}
              className={inputClass}
            >
              <option value="fade">{t.rotateModeFade}</option>
              <option value="type">{t.rotateModeType}</option>
            </select>
          </Field>
        ) : null}
        <p className="text-[10.5px] leading-4 text-slate-400">{t.rotateHint}</p>
      </div>
    </div>
  );
}
