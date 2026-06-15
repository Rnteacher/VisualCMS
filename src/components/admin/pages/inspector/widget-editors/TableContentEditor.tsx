"use client";

import { useState } from "react";
import type {
  TableAlign,
  TableDensity,
  TableStyle,
  TableWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  TABLE_ALIGNS,
  TABLE_DENSITIES,
  TABLE_STYLES,
  addTableColumn,
  addTableRow,
  moveTableRow,
  normalizeTableProps,
  removeTableColumn,
  removeTableRow,
  setTableOptions,
  updateTableBodyCell,
  updateTableHeaderCell,
} from "@/lib/grid-cms/table-utils";
import { csvToTableProps } from "@/lib/grid-cms/csv-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const tableT = he.admin.pages.detail.structuredEditor.widgetEditor.table;

type Props = {
  props: TableWidgetProps;
  onChange: (next: Partial<TableWidgetProps>) => void;
};

export function TableContentEditor({ props, onChange }: Props) {
  const normalized = normalizeTableProps(props);
  const atMaxRows = normalized.rows.length >= MAX_TABLE_ROWS;
  const atMaxColumns = normalized.headers.length >= MAX_TABLE_COLUMNS;

  const [csvText, setCsvText] = useState("");
  const [csvError, setCsvError] = useState(false);

  function handleImportCsv() {
    const imported = csvToTableProps(csvText);
    if (!imported) {
      setCsvError(true);
      return;
    }
    setCsvError(false);
    // Replace the table data, keeping formatting (caption/style/density/align).
    const base = setTableOptions(normalized, {});
    onChange({ ...base, headers: imported.headers, rows: imported.rows });
    setCsvText("");
  }

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{tableT.description}</p>

      {/* CSV import (W2) */}
      <div className="grid gap-2 rounded-md border border-gray-200 bg-gray-50 p-2.5">
        <p className="text-[12px] font-semibold text-slate-700">
          {tableT.csvImportTitle}
        </p>
        <textarea
          rows={3}
          dir="ltr"
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            if (csvError) setCsvError(false);
          }}
          placeholder={tableT.csvPlaceholder}
          className={`${inputClass} font-mono text-[11.5px] leading-4`}
        />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleImportCsv}
            disabled={csvText.trim() === ""}
            className="rounded-md border border-indigo-300 bg-white px-2.5 py-1 text-[11.5px] font-medium text-indigo-700 transition-colors hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-50"
          >
            {tableT.csvImportButton}
          </button>
          {csvError ? (
            <span className="text-[10.5px] text-red-500">
              {tableT.csvEmptyError}
            </span>
          ) : null}
        </div>
        <p className="text-[10.5px] leading-4 text-slate-400">{tableT.csvHint}</p>
      </div>

      <Field label={tableT.captionLabel}>
        <input
          type="text"
          value={normalized.caption ?? ""}
          onChange={(e) =>
            onChange(setTableOptions(normalized, { caption: e.target.value }))
          }
          className={inputClass}
        />
      </Field>

      <div className="grid gap-3 md:grid-cols-3">
        <Field label={tableT.style}>
          <select
            value={normalized.style}
            onChange={(e) =>
              onChange(
                setTableOptions(normalized, {
                  style: e.target.value as TableStyle,
                }),
              )
            }
            className={inputClass}
          >
            {TABLE_STYLES.map((style) => (
              <option key={style} value={style}>
                {tableT.styleOptions[style]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={tableT.density}>
          <select
            value={normalized.density}
            onChange={(e) =>
              onChange(
                setTableOptions(normalized, {
                  density: e.target.value as TableDensity,
                }),
              )
            }
            className={inputClass}
          >
            {TABLE_DENSITIES.map((density) => (
              <option key={density} value={density}>
                {tableT.densityOptions[density]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={tableT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(
                setTableOptions(normalized, {
                  align: e.target.value as TableAlign,
                }),
              )
            }
            className={inputClass}
          >
            {TABLE_ALIGNS.map((align) => (
              <option key={align} value={align}>
                {tableT.alignOptions[align]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.firstColumnHeader}
          onChange={(e) =>
            onChange(
              setTableOptions(normalized, {
                firstColumnHeader: e.target.checked,
              }),
            )
          }
        />
        {tableT.firstColumnHeader}
      </label>

      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.sortable}
          onChange={(e) =>
            onChange(setTableOptions(normalized, { sortable: e.target.checked }))
          }
        />
        {tableT.sortable}
      </label>

      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.searchable}
          onChange={(e) =>
            onChange(setTableOptions(normalized, { searchable: e.target.checked }))
          }
        />
        {tableT.searchable}
      </label>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11.5px] font-semibold text-zinc-600">
            {tableT.columnsLabel}
          </p>
          <button
            type="button"
            onClick={() => onChange(addTableColumn(normalized))}
            disabled={atMaxColumns}
            className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {tableT.addColumn}
          </button>
        </div>

        {normalized.headers.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{tableT.emptyPlaceholder}</p>
        ) : (
          <div className="grid gap-2">
            {normalized.headers.map((header, columnIndex) => (
              <div key={header.id} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-center text-[11px] font-semibold text-zinc-500">
                  {columnIndex + 1}
                </span>
                <input
                  type="text"
                  value={header.text}
                  onChange={(e) =>
                    onChange(
                      updateTableHeaderCell(
                        normalized,
                        columnIndex,
                        e.target.value,
                      ),
                    )
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange(removeTableColumn(normalized, columnIndex))
                  }
                  title={tableT.removeColumn}
                  aria-label={tableT.removeColumn}
                  className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] text-red-600 hover:bg-red-50"
                >
                  x
                </button>
              </div>
            ))}
          </div>
        )}
        {atMaxColumns ? (
          <p className="text-[11px] text-amber-600">
            {tableT.maxColumnsReached}
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11.5px] font-semibold text-zinc-600">
            {tableT.rowsLabel}
          </p>
          <button
            type="button"
            onClick={() => onChange(addTableRow(normalized))}
            disabled={atMaxRows}
            className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {tableT.addRow}
          </button>
        </div>

        {normalized.rows.map((row, rowIndex) => (
          <div
            key={row.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">
                {tableT.rowLabel} {rowIndex + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveTableRow(normalized, rowIndex, -1))}
                  disabled={rowIndex === 0}
                  title={tableT.moveUp}
                  aria-label={tableT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ^
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveTableRow(normalized, rowIndex, 1))}
                  disabled={rowIndex === normalized.rows.length - 1}
                  title={tableT.moveDown}
                  aria-label={tableT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  v
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeTableRow(normalized, row.id))}
                  title={tableT.removeRow}
                  aria-label={tableT.removeRow}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  x
                </button>
              </div>
            </div>

            <div className="grid gap-2">
              {row.cells.map((cell, columnIndex) => (
                <Field
                  key={cell.id}
                  label={
                    normalized.headers[columnIndex]?.text.trim() ||
                    `${tableT.columnLabel} ${columnIndex + 1}`
                  }
                >
                  <input
                    type="text"
                    value={cell.text}
                    onChange={(e) =>
                      onChange(
                        updateTableBodyCell(
                          normalized,
                          row.id,
                          columnIndex,
                          e.target.value,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
          </div>
        ))}
        {atMaxRows ? (
          <p className="text-[11px] text-amber-600">
            {tableT.maxRowsReached}
          </p>
        ) : null}
      </div>
    </div>
  );
}
