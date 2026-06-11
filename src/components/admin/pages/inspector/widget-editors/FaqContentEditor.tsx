"use client";

import type { FaqBehavior, FaqStyle, FaqWidgetProps } from "@/lib/grid-cms/schema";
import {
  FAQ_BEHAVIORS,
  FAQ_STYLES,
  MAX_FAQ_ITEMS,
  addFaqItem,
  moveFaqItem,
  normalizeFaqProps,
  removeFaqItem,
  setFaqOption,
  updateFaqItem,
} from "@/lib/grid-cms/faq-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const faqT = he.admin.pages.detail.structuredEditor.widgetEditor.faq;

type Props = {
  props: FaqWidgetProps;
  onChange: (next: Partial<FaqWidgetProps>) => void;
};

export function FaqContentEditor({ props, onChange }: Props) {
  const normalized = normalizeFaqProps(props);
  const atMax = normalized.items.length >= MAX_FAQ_ITEMS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{faqT.description}</p>

      {/* Options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={faqT.behavior}>
          <select
            value={normalized.behavior}
            onChange={(e) =>
              onChange(setFaqOption(normalized, { behavior: e.target.value as FaqBehavior }))
            }
            className={inputClass}
          >
            {FAQ_BEHAVIORS.map((b) => (
              <option key={b} value={b}>
                {faqT.behaviorOptions[b]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={faqT.style}>
          <select
            value={normalized.style}
            onChange={(e) => onChange(setFaqOption(normalized, { style: e.target.value as FaqStyle }))}
            className={inputClass}
          >
            {FAQ_STYLES.map((s) => (
              <option key={s} value={s}>
                {faqT.styleOptions[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Items */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{faqT.itemsLabel}</p>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{faqT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveFaqItem(normalized, index, -1))}
                  disabled={index === 0}
                  title={faqT.moveUp}
                  aria-label={faqT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveFaqItem(normalized, index, 1))}
                  disabled={index === normalized.items.length - 1}
                  title={faqT.moveDown}
                  aria-label={faqT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeFaqItem(normalized, item.id))}
                  title={faqT.removeItem}
                  aria-label={faqT.removeItem}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <Field label={faqT.questionLabel}>
              <input
                type="text"
                value={item.question}
                onChange={(e) =>
                  onChange(updateFaqItem(normalized, item.id, { question: e.target.value }))
                }
                className={inputClass}
                dir="rtl"
              />
            </Field>

            <Field label={faqT.answerLabel}>
              <textarea
                value={item.answer}
                onChange={(e) =>
                  onChange(updateFaqItem(normalized, item.id, { answer: e.target.value }))
                }
                className={textareaClass}
                dir="rtl"
                rows={3}
              />
            </Field>

            <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
              <input
                type="checkbox"
                checked={item.initiallyOpen === true}
                onChange={(e) =>
                  onChange(updateFaqItem(normalized, item.id, { initiallyOpen: e.target.checked }))
                }
              />
              {faqT.initiallyOpen}
            </label>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addFaqItem(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {faqT.addItem}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{faqT.maxItemsReached}</p> : null}
    </div>
  );
}
