/**
 * X7K foundation widget assertions (updated for X7K-Fix).
 *
 * Run:
 *   npx tsx src/lib/grid-cms/foundation-widgets.assertions.ts
 */

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { widgetRegistry } from "./widgets";
import {
  DIVIDER_STYLES,
  DIVIDER_THICKNESSES,
  FOUNDATION_TONES,
  ICON_NAMES,
  ICON_SIZES,
  SPACER_PUBLIC_ROW_HEIGHT_PX,
  getSpacerMinHeightPx,
  isIconName,
  normalizeDividerProps,
  normalizeIconProps,
} from "./foundation-widgets";
import { ICON_REGISTRY, getIconEntry, listIconEntries } from "./icon-registry";
import { createDefaultWidget } from "./defaults";
import {
  getDesignUnitProfile,
  listDesignUnitProfiles,
} from "./design-unit-profiles";
import type {
  DividerWidgetProps,
  GridSection,
  IconWidgetProps,
  WidgetPlacement,
  WidgetType,
} from "./schema";
import { DividerWidget } from "./renderer/widgets/DividerWidget";
import { SpacerWidget } from "./renderer/widgets/SpacerWidget";
import { IconWidget } from "./renderer/widgets/IconWidget";
import { SectionRenderer } from "./renderer/SectionRenderer";
import { he } from "@/lib/i18n/he";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

function hasRawRglKeys(placement: Omit<WidgetPlacement, "widgetId">): boolean {
  return ["x", "y", "w", "h"].some((key) => key in placement);
}

console.log("foundation-widgets assertions (X7K-Fix)");

// Registry and canonical defaults.
for (const type of ["divider", "spacer", "icon"] as WidgetType[]) {
  check(`${type} exists in widgetRegistry`, type in widgetRegistry);
  check(
    `${type} default placement uses canonical keys only`,
    !hasRawRglKeys(widgetRegistry[type].defaultPlacement),
  );
  const widget = createDefaultWidget(type);
  check(`${type} default widget has matching type`, widget.type === type);
  check(`${type} default props live under props`, "props" in widget);
  check(`${type} default widget has no style field`, !("style" in widget));
  check(`${type} default widget has no advanced field`, !("advanced" in widget));
}

check(
  "divider default is full-width horizontal separator",
  widgetRegistry.divider.defaultPlacement.col === 1 &&
    widgetRegistry.divider.defaultPlacement.colSpan === 12 &&
    widgetRegistry.divider.defaultPlacement.rowSpan === 1,
);
check(
  "spacer default uses canonical col/row/colSpan and a resizable frame height",
  widgetRegistry.spacer.defaultPlacement.col === 1 &&
    widgetRegistry.spacer.defaultPlacement.row === 1 &&
    widgetRegistry.spacer.defaultPlacement.colSpan === 12 &&
    widgetRegistry.spacer.defaultPlacement.rowSpan >= 1,
);
check(
  "icon default is a compact selectable tile",
  widgetRegistry.icon.defaultPlacement.colSpan === 2 &&
    widgetRegistry.icon.defaultPlacement.rowSpan === 2,
);

// Divider normalization and rendering (regression: unchanged).
{
  const normalized = normalizeDividerProps({
    orientation: "not-real",
    thickness: "huge",
    style: "double",
    tone: "brand",
    label: "  ",
    decorative: undefined,
  } as unknown as DividerWidgetProps);
  check("divider invalid orientation falls back", normalized.orientation === "horizontal");
  check("divider invalid thickness falls back", normalized.thickness === "thin");
  check("divider invalid style falls back", normalized.style === "solid");
  check("divider invalid tone falls back", normalized.tone === "muted");
  check("divider decorative defaults true", normalized.decorative === true);

  const html = renderToStaticMarkup(
    createElement(DividerWidget, { props: widgetRegistry.divider.defaultProps }),
  );
  check("decorative horizontal divider renders semantic hr", html.includes("<hr"));
  check("decorative horizontal divider is aria-hidden", html.includes('aria-hidden="true"'));
  check("divider renderer uses tokenized style output", html.includes("border-top"));
  check("divider allowlists thickness values", DIVIDER_THICKNESSES.length === 3);
  check("divider allowlists line styles", DIVIDER_STYLES.length === 3);
}

// Spacer — frame-size-driven (X7K-Fix).
{
  // Spacer renderer does not read props.size: it accepts no props at all.
  check("SpacerWidget takes no props (frame-driven)", SpacerWidget.length === 0);

  const html = renderToStaticMarkup(createElement(SpacerWidget));
  check("spacer renders a neutral aria-hidden block", html.includes("<div") && html.includes('aria-hidden="true"'));
  check("spacer fills its grid cell height", html.includes("h-full"));
  check("spacer public markup has no fixed pixel height", !/height:\s*\d+px/.test(html));
  check("spacer public markup has no editor placeholder text", !html.includes("editorPlaceholder"));
  const spacerEditorLabel =
    he.admin.pages.detail.structuredEditor.widgetEditor.spacer.editorPlaceholder;
  check("spacer public markup shows no editor label", !html.includes(spacerEditorLabel));
  check("spacer public markup shows no size token text", !/xs|2xl/.test(html));

  // rowSpan-derived height helper.
  check("spacer min-height grows with rowSpan", getSpacerMinHeightPx(3) === 3 * SPACER_PUBLIC_ROW_HEIGHT_PX);
  check("spacer min-height falls back for invalid rowSpan", getSpacerMinHeightPx(undefined) === SPACER_PUBLIC_ROW_HEIGHT_PX);
  check("spacer min-height clamps below 1 to one row", getSpacerMinHeightPx(0) === SPACER_PUBLIC_ROW_HEIGHT_PX);

  // Public section renders spacer height from placement rowSpan, and a legacy
  // saved props.size does NOT crash and does NOT force a fixed public height.
  const legacySpacer = {
    id: "legacy-spacer",
    type: "spacer" as const,
    props: { size: "2xl" } as IconWidgetProps & { size: string },
  };
  const section: GridSection = {
    id: "spacer-section",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    widgets: [legacySpacer as never],
    layouts: {
      desktop: [{ widgetId: "legacy-spacer", col: 1, row: 1, colSpan: 12, rowSpan: 3 }],
      tablet: [{ widgetId: "legacy-spacer", col: 1, row: 1, colSpan: 8, rowSpan: 3 }],
      mobile: [{ widgetId: "legacy-spacer", col: 1, row: 1, colSpan: 4, rowSpan: 3 }],
    },
  };
  const sectionHtml = renderToStaticMarkup(
    createElement(SectionRenderer, { section }),
  );
  check(
    "public section gives spacer a rowSpan-derived min-height",
    sectionHtml.includes(`min-height:${3 * SPACER_PUBLIC_ROW_HEIGHT_PX}px`),
  );
  check(
    "legacy props.size does not produce a 2xl fixed height (128px)",
    !sectionHtml.includes("height:128px"),
  );
}

// Icon — library registry, allowlist, fallback, accessibility, renderer safety.
{
  check("icon allowlist contains the curated subset", ICON_NAMES.length === 24);
  check("icon size allowlist contains four sizes", ICON_SIZES.length === 4);
  check(
    "foundation tones are fixed",
    JSON.stringify([...FOUNDATION_TONES].sort()) ===
      JSON.stringify(["accent", "muted", "primary", "text"]),
  );

  // Registry uses imported library components for every allowlisted id.
  check("icon registry covers every allowlisted id", ICON_NAMES.every((id) => id in ICON_REGISTRY));
  check("icon registry size equals allowlist size", listIconEntries().length === ICON_NAMES.length);
  check(
    "every registry entry exposes a function component from the library",
    listIconEntries().every((e) => typeof e.Icon === "function" || typeof e.Icon === "object"),
  );

  // Allowlist guard + safe fallback.
  check("isIconName accepts an allowlisted id", isIconName("arrowRight"));
  check("isIconName rejects arbitrary input", !isIconName("<svg>") && !isIconName("definitely-not-an-icon"));
  check("getIconEntry falls back safely for invalid id", getIconEntry("not-real").id === "star");
  check("getIconEntry falls back safely for undefined", getIconEntry(undefined).id === "star");

  const normalized = normalizeIconProps({
    icon: "<svg>",
    size: "giant",
    tone: "rainbow",
    decorative: false,
    label: "",
  } as unknown as IconWidgetProps);
  check("icon invalid name falls back", normalized.icon === "star");
  check("icon invalid size falls back", normalized.size === "md");
  check("icon invalid tone falls back", normalized.tone === "primary");
  check("icon decorative false is preserved", normalized.decorative === false);

  const decorative = renderToStaticMarkup(
    createElement(IconWidget, { props: widgetRegistry.icon.defaultProps }),
  );
  check("decorative icon renders an svg from the library", decorative.includes("<svg"));
  check("decorative icon uses currentColor stroke", decorative.includes("currentColor"));
  check("decorative icon is aria-hidden", decorative.includes('aria-hidden="true"'));
  check("decorative icon has no img role", !decorative.includes('role="img"'));

  const accessible = renderToStaticMarkup(
    createElement(IconWidget, {
      props: { icon: "mail", decorative: false, label: "Contact" },
    }),
  );
  check("accessible icon exposes img role", accessible.includes('role="img"'));
  check("accessible icon uses provided label", accessible.includes('aria-label="Contact"'));

  // Invalid id renders the fallback icon rather than crashing / echoing input.
  const invalid = renderToStaticMarkup(
    createElement(IconWidget, {
      props: { icon: "<script>" as unknown as IconWidgetProps["icon"], decorative: true },
    }),
  );
  check("invalid icon id renders a safe svg", invalid.includes("<svg"));
  check("icon renderer never echoes raw svg input", !invalid.includes("&lt;script&gt;") && !invalid.includes("<script"));
}

// Profile allowlists and containment invariants (regression).
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const header = getDesignUnitProfile("header");
  const footer = getDesignUnitProfile("footer");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");

  for (const type of ["divider", "spacer", "icon"] as WidgetType[]) {
    check(`page allows ${type}`, page.allowedWidgetTypes.includes(type));
    check(`component allows ${type}`, component.allowedWidgetTypes.includes(type));
  }
  check("hero allows spacer", hero.allowedWidgetTypes.includes("spacer"));
  check("hero allows icon", hero.allowedWidgetTypes.includes("icon"));
  check("hero does not allow divider", !hero.allowedWidgetTypes.includes("divider"));
  check("cta allows spacer", cta.allowedWidgetTypes.includes("spacer"));
  check("cta allows icon", cta.allowedWidgetTypes.includes("icon"));
  check("cta does not allow divider", !cta.allowedWidgetTypes.includes("divider"));
  check("header allows icon", header.allowedWidgetTypes.includes("icon"));
  check("header does not allow spacer", !header.allowedWidgetTypes.includes("spacer"));
  check("header does not allow divider", !header.allowedWidgetTypes.includes("divider"));
  check("footer allows divider", footer.allowedWidgetTypes.includes("divider"));
  check("footer allows spacer", footer.allowedWidgetTypes.includes("spacer"));
  check("footer allows icon", footer.allowedWidgetTypes.includes("icon"));

  for (const profile of listDesignUnitProfiles()) {
    check(
      `${profile.kind} does not expose componentInstance in palette`,
      !profile.allowedWidgetTypes.includes("componentInstance" as WidgetType),
    );
  }
  check(
    "non-page profiles keep linked insertion disabled",
    !component.allowLinkedComponentInsertion &&
      !header.allowLinkedComponentInsertion &&
      !footer.allowLinkedComponentInsertion &&
      !hero.allowLinkedComponentInsertion &&
      !cta.allowLinkedComponentInsertion,
  );
}

// Source-level renderer/security/editor/package checks.
{
  const widgetRenderer = readFileSync(
    "src/lib/grid-cms/renderer/WidgetRenderer.tsx",
    "utf8",
  );
  const iconWidget = readFileSync(
    "src/lib/grid-cms/renderer/widgets/IconWidget.tsx",
    "utf8",
  );
  const iconRegistry = readFileSync("src/lib/grid-cms/icon-registry.ts", "utf8");
  const spacerWidget = readFileSync(
    "src/lib/grid-cms/renderer/widgets/SpacerWidget.tsx",
    "utf8",
  );
  const gridEditor = readFileSync(
    "src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx",
    "utf8",
  );
  const foundation = readFileSync("src/lib/grid-cms/foundation-widgets.ts", "utf8");
  const spacerInspector = readFileSync(
    "src/components/admin/pages/inspector/widget-editors/SpacerContentEditor.tsx",
    "utf8",
  );
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
    dependencies?: Record<string, string>;
  };

  check("WidgetRenderer has divider branch", widgetRenderer.includes('case "divider"'));
  check("WidgetRenderer has spacer branch", widgetRenderer.includes('case "spacer"'));
  check("WidgetRenderer has icon branch", widgetRenderer.includes('case "icon"'));

  // Single icon library boundary: only icon-registry imports it.
  check("icon registry imports the single approved library", iconRegistry.includes('from "lucide-react"'));
  check("icon-registry does not import a second icon library", !iconRegistry.includes("iconify") && !iconRegistry.includes("@heroicons") && !iconRegistry.includes("react-icons"));
  check("IconWidget resolves icons via the allowlisted resolver", iconWidget.includes("getIconSvgChildren"));
  check("IconWidget does not use dangerouslySetInnerHTML", !iconWidget.includes("dangerouslySetInnerHTML"));
  check("IconWidget does not hand-roll raw svg path data", !iconWidget.includes("<path"));
  check("foundation-widgets no longer ships a hand-made icon path allowlist", !foundation.includes("ICON_PATHS"));
  check("package.json declares the approved icon library", Boolean(pkg.dependencies?.["lucide-react"]));
  check("package.json declares no other icon library", !pkg.dependencies?.["@iconify/react"] && !pkg.dependencies?.["react-icons"] && !pkg.dependencies?.["@heroicons/react"]);

  // Spacer: no size control, no prop-size dependence.
  check("spacer inspector has no size selector", !spacerInspector.includes("<select") && !spacerInspector.includes("SPACER_SIZES"));
  check("SpacerWidget does not read props.size", !spacerWidget.includes("props.size") && !spacerWidget.includes("normalizeSpacerProps"));
  check("editor spacer placeholder shows no size/px text", gridEditor.includes("EditorSpacerPlaceholder") && !gridEditor.includes("sizeOptions[size]") && !gridEditor.includes("heightPx"));

  check("legacy hero widget remains registered", "hero" in widgetRegistry);
  check("legacy cta widget remains registered", "cta" in widgetRegistry);
}

// Canonical placement helper check with a complete layout.
{
  const divider = createDefaultWidget("divider");
  const spacer = createDefaultWidget("spacer");
  const icon = createDefaultWidget("icon");
  const section: GridSection = {
    id: "foundation-section",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    widgets: [divider, spacer, icon],
    layouts: {
      desktop: [
        { widgetId: divider.id, col: 1, row: 1, colSpan: 12, rowSpan: 1 },
        { widgetId: spacer.id, col: 1, row: 2, colSpan: 12, rowSpan: 2 },
        { widgetId: icon.id, col: 1, row: 4, colSpan: 2, rowSpan: 2 },
      ],
      tablet: [
        { widgetId: divider.id, col: 1, row: 1, colSpan: 8, rowSpan: 1 },
        { widgetId: spacer.id, col: 1, row: 2, colSpan: 8, rowSpan: 2 },
        { widgetId: icon.id, col: 1, row: 4, colSpan: 2, rowSpan: 2 },
      ],
      mobile: [
        { widgetId: divider.id, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
        { widgetId: spacer.id, col: 1, row: 2, colSpan: 4, rowSpan: 2 },
        { widgetId: icon.id, col: 1, row: 4, colSpan: 2, rowSpan: 2 },
      ],
    },
  };
  check(
    "foundation scratch section has complete breakpoint layouts",
    ["desktop", "tablet", "mobile"].every((bp) =>
      Array.isArray(section.layouts[bp as keyof typeof section.layouts]),
    ),
  );
  check(
    "foundation scratch section has no raw RGL keys",
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every(
        (placement) => !["x", "y", "w", "h"].some((key) => key in placement),
      ),
    ),
  );
}

if (failures > 0) {
  console.error(`\n${failures} foundation-widget assertion(s) failed.`);
  process.exit(1);
}

console.log("\nfoundation-widgets assertions passed.");
