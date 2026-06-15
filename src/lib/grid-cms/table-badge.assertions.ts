/**
 * X7O-E Table + Badge widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/table-badge.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { collectMediaAssetIds } from "./media-asset-ids";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { getDesignUnitProfile } from "./design-unit-profiles";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { TableWidget } from "./renderer/widgets/TableWidget";
import { BadgeWidget } from "./renderer/widgets/BadgeWidget";
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  TABLE_ALIGNS,
  TABLE_DENSITIES,
  TABLE_STYLES,
  deepCloneTableProps,
  normalizeTableProps,
  sectionsNeedTableRuntime,
  setTableOptions,
} from "./table-utils";
import {
  BADGE_SIZES,
  BADGE_TONES,
  BADGE_VARIANTS,
  normalizeBadgeProps,
} from "./badge-utils";
import { he } from "@/lib/i18n/he";
import type {
  BadgeWidgetProps,
  GridPageLayout,
  TableWidgetProps,
  WidgetType,
} from "./schema";

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

console.log("table + badge assertions (X7O-E)");

// --- Schema / registry / defaults ---
{
  check("table exists in widgetRegistry", "table" in widgetRegistry);
  check("badge exists in widgetRegistry", "badge" in widgetRegistry);
  const tablePlacement = widgetRegistry.table.defaultPlacement;
  const badgePlacement = widgetRegistry.badge.defaultPlacement;
  check(
    "table default placement canonical 12x5",
    !["x", "y", "w", "h"].some((k) => k in tablePlacement) &&
      tablePlacement.colSpan === 12 &&
      tablePlacement.rowSpan === 5,
  );
  check(
    "badge default placement canonical 3x1",
    !["x", "y", "w", "h"].some((k) => k in badgePlacement) &&
      badgePlacement.colSpan === 3 &&
      badgePlacement.rowSpan === 1,
  );
  const table = createDefaultWidget("table").props as TableWidgetProps;
  check("table default has 3 columns and 3 rows", table.headers.length === 3 && table.rows.length === 3);
  check("table default row cell counts match headers", table.rows.every((row) => row.cells.length === table.headers.length));
  check("table default ids unique", (() => {
    const ids = [
      ...table.headers.map((cell) => cell.id),
      ...table.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
    ];
    return new Set(ids).size === ids.length;
  })());
  const badge = createDefaultWidget("badge").props as BadgeWidgetProps;
  check("badge default props valid", badge.text.length > 0 && badge.variant === "soft" && badge.tone === "default" && badge.size === "md");
  check("option constants", TABLE_STYLES.length === 3 && TABLE_DENSITIES.length === 3 && TABLE_ALIGNS.length === 3 && BADGE_VARIANTS.length === 3 && BADGE_TONES.length === 6 && BADGE_SIZES.length === 3);
}

// --- Table normalization ---
{
  const messy = normalizeTableProps({
    caption: "Schedule",
    headers: [
      { id: "dup", text: "Day" },
      { id: "dup", text: "Time" },
      { id: "h3", text: "Room" },
      { id: "h4", text: "Extra" },
      { id: "h5", text: "Extra2" },
      { id: "h6", text: "Extra3" },
      { id: "h7", text: "Too far" },
    ],
    rows: Array.from({ length: MAX_TABLE_ROWS + 4 }, (_, index) => ({
      id: index === 0 ? "row-dup" : index === 1 ? "row-dup" : `r-${index}`,
      cells: [
        { id: "cell-dup", text: `R${index}` },
        { id: "cell-dup", text: "10:00" },
      ],
    })),
    style: "not-real",
    density: "tiny",
    align: "justify",
  } as unknown);
  check("table columns capped", messy.headers.length === MAX_TABLE_COLUMNS);
  check("table rows capped", messy.rows.length === MAX_TABLE_ROWS);
  check("table repairs row/cell counts", messy.rows.every((row) => row.cells.length === messy.headers.length));
  const ids = [
    ...messy.headers.map((cell) => cell.id),
    ...messy.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
  ];
  check("table ids unique after repair", new Set(ids).size === ids.length);
  check("invalid table options fall back", messy.style === "plain" && messy.density === "normal" && messy.align === "start");

  const input: TableWidgetProps = {
    headers: [{ id: "h1", text: "H" }],
    rows: [{ id: "r1", cells: [{ id: "c1", text: "C" }] }],
  };
  const snapshot = JSON.stringify(input);
  normalizeTableProps(input);
  check("normalizeTableProps does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Badge normalization ---
{
  const badge = normalizeBadgeProps({
    text: "Open registration",
    variant: "rainbow",
    tone: "custom",
    size: "huge",
  } as unknown);
  check("badge invalid options fall back", badge.variant === "soft" && badge.tone === "default" && badge.size === "md");
  check("badge text preserved as plain string", badge.text === "Open registration");
}

// --- Public renderers ---
{
  const tableProps = normalizeTableProps({
    caption: "Hours",
    headers: [
      { id: "h1", text: "Day" },
      { id: "h2", text: "Open" },
      { id: "h3", text: "Close" },
    ],
    rows: [
      {
        id: "r1",
        cells: [
          { id: "c1", text: "Sunday" },
          { id: "c2", text: "08:00" },
          { id: "c3", text: "14:00" },
        ],
      },
    ],
    firstColumnHeader: true,
  });
  const tableHtml = renderToStaticMarkup(createElement(TableWidget, { props: tableProps }));
  check("table wrapper marker present", tableHtml.includes('data-widget="table"'));
  check("table renders semantic table tags", tableHtml.includes("<table") && tableHtml.includes("<caption") && tableHtml.includes("<thead") && tableHtml.includes("<tbody"));
  check("table firstColumnHeader uses row scope", tableHtml.includes('scope="row"'));
  check("table text is escaped", renderToStaticMarkup(createElement(TableWidget, { props: normalizeTableProps({ headers: [{ id: "h", text: "<b>H</b>" }], rows: [{ id: "r", cells: [{ id: "c", text: "<script>x</script>" }] }] }) })).includes("&lt;script&gt;"));
  check("empty table renders nothing", renderToStaticMarkup(createElement(TableWidget, { props: normalizeTableProps({ headers: [], rows: [] }) })) === "");
  check("table renderer RGL-free", !RGL_RE.test(tableHtml));
  check("table renderer emits no script", !tableHtml.includes("<script"));

  const badgeHtml = renderToStaticMarkup(createElement(BadgeWidget, { props: { text: "Coming soon", tone: "warning", variant: "outline", size: "lg" } }));
  check("badge wrapper marker present", badgeHtml.includes('data-widget="badge"'));
  check("badge text renders", badgeHtml.includes("Coming soon"));
  check("badge uses allowlisted token class", badgeHtml.includes("ring-amber-500"));
  check("empty badge renders nothing", renderToStaticMarkup(createElement(BadgeWidget, { props: { text: "" } })) === "");
  check("badge escapes html", renderToStaticMarkup(createElement(BadgeWidget, { props: { text: "<img src=x>" } })).includes("&lt;img"));
  check("badge renderer RGL-free", !RGL_RE.test(badgeHtml));
  check("badge renderer emits no script", !badgeHtml.includes("<script"));
}

// --- Source-level boundaries ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const tableSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TableWidget.tsx", "utf8");
  const badgeSrc = readFileSync("src/lib/grid-cms/renderer/widgets/BadgeWidget.tsx", "utf8");
  check("WidgetRenderer has table branch", widgetRenderer.includes('case "table"'));
  check("WidgetRenderer has badge branch", widgetRenderer.includes('case "badge"'));
  check("public renderers do not import RGL", !RGL_RE.test(tableSrc) && !RGL_RE.test(badgeSrc));
  check("public renderers are not client components", !tableSrc.includes('"use client"') && !badgeSrc.includes('"use client"'));
  check("public renderers have no event handlers/hooks", !/onClick|addEventListener|useState|useEffect/.test(tableSrc + badgeSrc));
  check("public renderers have no dangerouslySetInnerHTML", !tableSrc.includes("dangerouslySetInnerHTML") && !badgeSrc.includes("dangerouslySetInnerHTML"));
}

// --- Duplication / pattern insert regenerate table ids ---
{
  const props: TableWidgetProps = {
    caption: "C",
    headers: [{ id: "h1", text: "A" }, { id: "h2", text: "B" }],
    rows: [{ id: "r1", cells: [{ id: "c1", text: "1" }, { id: "c2", text: "2" }] }],
    style: "striped",
    density: "compact",
    align: "center",
    firstColumnHeader: true,
  };
  const originalIds = new Set([
    ...props.headers.map((cell) => cell.id),
    ...props.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
  ]);
  const cloned = deepCloneTableProps(props);
  const clonedIds = [
    ...cloned.headers.map((cell) => cell.id),
    ...cloned.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
  ];
  check("deepCloneTableProps regenerates ids", clonedIds.every((id) => !originalIds.has(id)));
  check("deepCloneTableProps preserves content/options", cloned.caption === "C" && cloned.rows[0].cells[1].text === "2" && cloned.style === "striped" && cloned.firstColumnHeader === true);

  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [{ id: "tbl", type: "table", props } as never],
        layouts: { desktop: [{ widgetId: "tbl", col: 1, row: 1, colSpan: 12, rowSpan: 5 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "tbl");
  check("duplicateWidgetInLayout duplicates table", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupProps = dupWidget?.props as TableWidgetProps;
    const dupIds = [
      ...dupProps.headers.map((cell) => cell.id),
      ...dupProps.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
    ];
    check("duplicated table has independent ids", dupIds.every((id) => !originalIds.has(id)));
  }
  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aProps = insertA[0].widgets[0].props as TableWidgetProps;
  const bProps = insertB[0].widgets[0].props as TableWidgetProps;
  const aIds = [
    ...aProps.headers.map((cell) => cell.id),
    ...aProps.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
  ];
  const bIds = [
    ...bProps.headers.map((cell) => cell.id),
    ...bProps.rows.flatMap((row) => [row.id, ...row.cells.map((cell) => cell.id)]),
  ];
  const aSet = new Set(aIds);
  check("pattern insert regenerates table ids", aIds.every((id) => !originalIds.has(id)));
  check("two pattern inserts share no table ids", bIds.every((id) => !aSet.has(id)));
}

// --- Media traversal unchanged ---
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "tbl", type: "table", props: { headers: [{ id: "h", text: "H" }], rows: [] } } as never,
          { id: "bdg", type: "badge", props: { text: "New" } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("table/badge contribute no media ids", collected.length === 1 && collected[0] === "asset-img");
}

// --- Profiles / nested palettes ---
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const footer = getDesignUnitProfile("footer");
  const header = getDesignUnitProfile("header");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const card = getDesignUnitProfile("card");
  check("page palette includes table and badge", page.allowedWidgetTypes.includes("table") && page.allowedWidgetTypes.includes("badge"));
  check("component palette includes table and badge", component.allowedWidgetTypes.includes("table") && component.allowedWidgetTypes.includes("badge"));
  check("footer includes badge and excludes table", footer.allowedWidgetTypes.includes("badge") && !footer.allowedWidgetTypes.includes("table"));
  check("restricted profiles exclude table", !header.allowedWidgetTypes.includes("table") && !hero.allowedWidgetTypes.includes("table") && !cta.allowedWidgetTypes.includes("table") && !card.allowedWidgetTypes.includes("table"));
  check("card allows badge", card.allowedWidgetTypes.includes("badge"));
  check("header/hero/cta exclude badge", !header.allowedWidgetTypes.includes("badge") && !hero.allowedWidgetTypes.includes("badge") && !cta.allowedWidgetTypes.includes("badge"));
  check("nested palettes exclude table and badge", ["tabs", "accordion", "cardsGrid"].every((kind) => {
    const allowed = getAllowedNestedWidgetTypes(kind);
    return !allowed.includes("table") && !allowed.includes("badge");
  }));
}

// --- i18n / regression ---
{
  const labels = he.admin.pages.detail.structuredEditor.widgetLabels;
  const editor = he.admin.pages.detail.structuredEditor.widgetEditor;
  check("table/badge labels present", typeof labels.table === "string" && typeof labels.badge === "string");
  check("table/badge inspector strings present", typeof editor.table.addRow === "string" && typeof editor.badge.toneOptions.warning === "string");
  for (const t of ["timeline", "map", "featureList", "faq", "socialLinks", "stats", "logoStrip", "testimonial", "gallery", "video", "embed", "tabs", "accordion", "cards", "cardsGrid", "hero", "cta"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

// --- W2: sortable / searchable options + runtime markup ---
{
  const base: TableWidgetProps = {
    headers: [{ id: "h1", text: "Name" }, { id: "h2", text: "Qty" }],
    rows: [
      { id: "r1", cells: [{ id: "a", text: "Apples" }, { id: "b", text: "5" }] },
      { id: "r2", cells: [{ id: "c", text: "Bananas" }, { id: "d", text: "12" }] },
    ],
  };
  check("normalize defaults sortable/searchable to false", !normalizeTableProps(base).sortable && !normalizeTableProps(base).searchable);
  check("setTableOptions toggles sortable", setTableOptions(base, { sortable: true }).sortable === true);
  check("setTableOptions toggles searchable", setTableOptions(base, { searchable: true }).searchable === true);
  check("normalize coerces non-boolean to false", !normalizeTableProps({ ...base, sortable: "yes" as unknown as boolean }).sortable);

  const plainHtml = renderToStaticMarkup(createElement(TableWidget, { props: normalizeTableProps(base) }));
  check("static table emits no data-table / sort / search attributes", !plainHtml.includes("data-table=") && !plainHtml.includes("data-table-sortable") && !plainHtml.includes("data-table-search"));

  const sortHtml = renderToStaticMarkup(createElement(TableWidget, { props: setTableOptions(base, { sortable: true }) }));
  check("sortable table carries data-table + data-table-sortable", sortHtml.includes("data-table=") && sortHtml.includes("data-table-sortable"));
  check("sortable headers carry data-sort-index + aria-sort", sortHtml.includes('data-sort-index="0"') && sortHtml.includes('aria-sort="none"'));

  const searchHtml = renderToStaticMarkup(createElement(TableWidget, { props: setTableOptions(base, { searchable: true }) }));
  check("searchable table renders a hidden search wrap + input", searchHtml.includes("data-table-search-wrap") && searchHtml.includes("data-table-search") && searchHtml.includes("hidden"));

  // Runtime-load deep scan
  const sec = (props: TableWidgetProps) => ({ widgets: [{ id: "w", type: "table", props }] });
  check("sectionsNeedTableRuntime false for a plain table", !sectionsNeedTableRuntime([sec(base)]));
  check("sectionsNeedTableRuntime true for a sortable table", sectionsNeedTableRuntime([sec(setTableOptions(base, { sortable: true }))]));
  check("sectionsNeedTableRuntime true for a searchable table", sectionsNeedTableRuntime([sec(setTableOptions(base, { searchable: true }))]));
  check(
    "sectionsNeedTableRuntime true for a nested (tabs panel) sortable table",
    sectionsNeedTableRuntime([
      { widgets: [{ id: "t", type: "tabs", props: { panels: [{ id: "p", sections: [sec(setTableOptions(base, { sortable: true }))] }] } }] },
    ]),
  );

  // runtime/table.js exists and is dependency-free + RGL-free
  const tableRuntime = readFileSync("public/runtime/table.js", "utf8");
  check("runtime/table.js has no imports/require", !/\bimport\b|\brequire\(/.test(tableRuntime));
  check("runtime/table.js contains no RGL", !RGL_RE.test(tableRuntime));
}

if (failures > 0) {
  console.error(`\n${failures} table/badge assertion(s) failed.`);
  process.exit(1);
}
console.log("\ntable + badge assertions passed.");
