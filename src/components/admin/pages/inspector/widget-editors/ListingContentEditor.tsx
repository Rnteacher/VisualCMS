"use client";

import type { ListingColumns, ListingSort, ListingWidgetProps } from "@/lib/grid-cms/schema";
import {
  LISTING_COLUMNS,
  LISTING_SORTS,
  MAX_LISTING_LIMIT,
  normalizeListingProps,
  setListingOption,
} from "@/lib/grid-cms/listing-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";
import { InlineCreateContentType } from "./InlineCreateContentType";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.listing;

type Props = {
  props: ListingWidgetProps;
  onChange: (next: Partial<ListingWidgetProps>) => void;
};

export function ListingContentEditor({ props, onChange }: Props) {
  const n = normalizeListingProps(props);

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.contentTypeKeyLabel}>
        <input
          type="text"
          value={n.contentTypeKey}
          onChange={(e) => onChange(setListingOption(n, { contentTypeKey: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="project"
        />
      </Field>
      <p className="text-[10.5px] leading-4 text-zinc-400">{t.contentTypeKeyHint}</p>

      {/* L1 — create a content type inline and bind to it immediately (#21). */}
      <InlineCreateContentType
        onCreated={(key) => onChange(setListingOption(n, { contentTypeKey: key }))}
      />

      <div className="grid gap-2 md:grid-cols-3">
        <Field label={t.limitLabel}>
          <input
            type="number"
            min={1}
            max={MAX_LISTING_LIMIT}
            step={1}
            value={n.limit}
            onChange={(e) => onChange(setListingOption(n, { limit: Number(e.target.value) }))}
            className={inputClass}
            dir="ltr"
          />
        </Field>
        <Field label={t.sortLabel}>
          <select
            value={n.sort}
            onChange={(e) => onChange(setListingOption(n, { sort: e.target.value as ListingSort }))}
            className={inputClass}
          >
            {LISTING_SORTS.map((s) => (
              <option key={s} value={s}>
                {t.sortOptions[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t.columnsLabel}>
          <select
            value={String(n.columns)}
            onChange={(e) =>
              onChange(setListingOption(n, { columns: Number(e.target.value) as ListingColumns }))
            }
            className={inputClass}
          >
            {LISTING_COLUMNS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <Field label={t.descriptionFieldLabel}>
          <input
            type="text"
            value={n.descriptionField}
            onChange={(e) => onChange(setListingOption(n, { descriptionField: e.target.value }))}
            className={inputClass}
            dir="ltr"
          />
        </Field>
        <Field label={t.imageFieldLabel}>
          <input
            type="text"
            value={n.imageField}
            onChange={(e) => onChange(setListingOption(n, { imageField: e.target.value }))}
            className={inputClass}
            dir="ltr"
          />
        </Field>
      </div>

      <Field label={t.linkBaseLabel}>
        <input
          type="text"
          value={n.linkBase}
          onChange={(e) => onChange(setListingOption(n, { linkBase: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="/projects"
        />
      </Field>
      <p className="text-[10.5px] leading-4 text-zinc-400">{t.linkBaseHint}</p>

      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
        <input
          type="checkbox"
          checked={n.searchable}
          onChange={(e) => onChange(setListingOption(n, { searchable: e.target.checked }))}
        />
        {t.searchableLabel}
      </label>
      <Field label={t.pageSizeLabel}>
        <input
          type="number"
          min={0}
          max={24}
          step={1}
          value={n.pageSize}
          onChange={(e) => onChange(setListingOption(n, { pageSize: Number(e.target.value) }))}
          className={inputClass}
          dir="ltr"
        />
      </Field>
      <p className="text-[10.5px] leading-4 text-zinc-400">{t.pageSizeHint}</p>

      {/* H3 — server pagination (zero-JS, crawlable). Only meaningful with a page size. */}
      {n.pageSize > 0 ? (
        <>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
            <input
              type="checkbox"
              checked={n.serverPaginated}
              onChange={(e) => onChange(setListingOption(n, { serverPaginated: e.target.checked }))}
            />
            {t.serverPaginatedLabel}
          </label>
          <p className="text-[10.5px] leading-4 text-zinc-400">{t.serverPaginatedHint}</p>
        </>
      ) : null}
    </div>
  );
}
