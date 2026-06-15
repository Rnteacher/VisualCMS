"use client";

import type { RichTextWidgetProps } from "@/lib/grid-cms/schema";
import {
  RICH_TEXT_TEXT_BLOCKS,
  RICH_TEXT_LIST_BLOCKS,
  normalizeRichTextBlocks,
  createDefaultRichTextBlocks,
  addRichTextBlock,
  removeRichTextBlock,
  moveRichTextBlock,
  setRichTextBlockType,
  setRichTextBlockText,
  toggleRichTextBlockMark,
  setRichTextBlockHref,
  addRichTextListItem,
  setRichTextListItemText,
  removeRichTextListItem,
  blockFirstText,
  type RichTextBlock,
  type RichTextBlockType,
} from "@/lib/grid-cms/rich-text-utils";
import { he } from "@/lib/i18n/he";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.richText;
const BLOCK_TYPES: RichTextBlockType[] = [...RICH_TEXT_TEXT_BLOCKS, ...RICH_TEXT_LIST_BLOCKS];

type Props = {
  props: RichTextWidgetProps;
  onChange: (next: Partial<RichTextWidgetProps>) => void;
};

const miniBtn =
  "rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40";

export function RichTextContentEditor({ props, onChange }: Props) {
  const blocks = normalizeRichTextBlocks(props.blocks);
  const isLegacy = blocks.length === 0 && !!props.html;

  function commit(next: RichTextBlock[]) {
    onChange({ blocks: next });
  }
  function ensure(): RichTextBlock[] {
    return blocks.length ? blocks : createDefaultRichTextBlocks();
  }

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.blocksNote}</p>
      {isLegacy ? <p className="text-[11px] text-amber-600">{t.legacyHtmlNote}</p> : null}

      {blocks.map((block, index) => {
        const isList = block.type === "ul" || block.type === "ol";
        return (
          <div key={index} className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
            <div className="flex items-center justify-between gap-2">
              <select
                value={block.type}
                onChange={(e) => commit(setRichTextBlockType(blocks, index, e.target.value as RichTextBlockType))}
                className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-[11px]"
              >
                {BLOCK_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {t.blockTypes[bt]}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => commit(moveRichTextBlock(blocks, index, -1))} disabled={index === 0} className={miniBtn}>↑</button>
                <button type="button" onClick={() => commit(moveRichTextBlock(blocks, index, 1))} disabled={index === blocks.length - 1} className={miniBtn}>↓</button>
                <button type="button" onClick={() => commit(removeRichTextBlock(blocks, index))} title={t.removeBlock} aria-label={t.removeBlock} className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50">✕</button>
              </div>
            </div>

            {isList ? (
              <div className="grid gap-1.5">
                {(block as { items: { text: string }[][] }).items.map((item, itemIndex) => (
                  <div key={itemIndex} className="flex items-center gap-1">
                    <input
                      type="text"
                      value={item[0]?.text ?? ""}
                      onChange={(e) => commit(setRichTextListItemText(blocks, index, itemIndex, e.target.value))}
                      className={inputClass}
                    />
                    <button type="button" onClick={() => commit(removeRichTextListItem(blocks, index, itemIndex))} title={t.removeItem} aria-label={t.removeItem} className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] text-red-600 hover:bg-red-50">✕</button>
                  </div>
                ))}
                <button type="button" onClick={() => commit(addRichTextListItem(blocks, index))} className="self-start rounded border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100">{t.addItem}</button>
              </div>
            ) : (
              <div className="grid gap-1.5">
                <input
                  type="text"
                  value={blockFirstText(block)}
                  onChange={(e) => commit(setRichTextBlockText(blocks, index, e.target.value))}
                  className={inputClass}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => commit(toggleRichTextBlockMark(blocks, index, "bold"))}
                    className={`${miniBtn} ${(block as { runs: { bold?: boolean }[] }).runs[0]?.bold ? "bg-zinc-200 font-bold" : ""}`}
                  >
                    {t.boldToggle}
                  </button>
                  <button
                    type="button"
                    onClick={() => commit(toggleRichTextBlockMark(blocks, index, "italic"))}
                    className={`${miniBtn} ${(block as { runs: { italic?: boolean }[] }).runs[0]?.italic ? "bg-zinc-200 italic" : ""}`}
                  >
                    {t.italicToggle}
                  </button>
                  <input
                    type="text"
                    value={(block as { runs: { href?: string }[] }).runs[0]?.href ?? ""}
                    onChange={(e) => commit(setRichTextBlockHref(blocks, index, e.target.value))}
                    className={`${inputClass} flex-1`}
                    dir="ltr"
                    placeholder={t.linkLabel}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => commit(addRichTextBlock(ensure(), "paragraph"))}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
      >
        {t.addBlock}
      </button>
    </div>
  );
}
