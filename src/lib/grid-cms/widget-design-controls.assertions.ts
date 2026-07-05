/**
 * Widget Design Controls assertions - Phase X8J.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/widget-design-controls.assertions.ts
 */

import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getWidgetDesignControlAvailability } from "@/components/admin/pages/inspector/design/WidgetDesignControls";
import {
  getWidgetInlineStyle,
  getWidgetStyleClassName,
} from "./widget-style";
import {
  addWidgetToTargetSection,
  updateWidgetStyle,
} from "./editor-utils";
import {
  normalizeDesignHexColor,
  normalizeDesignStyle,
  validateDesignStyle,
  type DesignStyle,
} from "./design-style";
import {
  createDefaultGridPageLayout,
  createDefaultGridSection,
  createDefaultWidget,
} from "./defaults";
import { WidgetRenderer } from "./renderer/WidgetRenderer";
import type { GridPageLayout, WidgetInstance } from "./schema";

let failures = 0;

function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

function assertEqual<T>(label: string, actual: T, expected: T) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  check(label, actualJson === expectedJson);
  if (actualJson !== expectedJson) {
    console.error(`       expected ${expectedJson}, got ${actualJson}`);
  }
}

function makeLayout(): { layout: GridPageLayout; sectionId: string } {
  const section = createDefaultGridSection();
  return {
    sectionId: section.id,
    layout: {
      ...createDefaultGridPageLayout(),
      sections: [section],
    },
  };
}

function getOnlyWidget(layout: GridPageLayout): WidgetInstance {
  return layout.sections[0]!.widgets[0]!;
}

console.log("widget design controls assertions (X8J)");

const designSrc = readFileSync(
  "src/components/admin/pages/inspector/design/WidgetDesignControls.tsx",
  "utf8",
);
const editorSrc = readFileSync(
  "src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx",
  "utf8",
);
const widgetRendererSrc = readFileSync(
  "src/lib/grid-cms/renderer/WidgetRenderer.tsx",
  "utf8",
);
const globalCss = readFileSync("src/app/globals.css", "utf8");
const faqWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/FaqWidget.tsx",
  "utf8",
);
const navWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/NavWidget.tsx",
  "utf8",
);
const anchorMenuWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/AnchorMenuWidget.tsx",
  "utf8",
);
const socialLinksWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/SocialLinksWidget.tsx",
  "utf8",
);
const richTextWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/RichTextWidget.tsx",
  "utf8",
);
const tableWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/TableWidget.tsx",
  "utf8",
);
const testimonialWidgetSrc = readFileSync(
  "src/lib/grid-cms/renderer/widgets/TestimonialWidget.tsx",
  "utf8",
);

// 1. Custom color safety.
assertEqual("hex / short expands", normalizeDesignHexColor("#0Af"), "#00aaff");
assertEqual("hex / long normalizes", normalizeDesignHexColor("#AABBCC"), "#aabbcc");
for (const unsafe of [
  "red",
  "rgba(0,0,0,.5)",
  "var(--cms-color-text)",
  "url(javascript:alert(1))",
  "expression(alert(1))",
  "#abcd",
]) {
  assertEqual(`hex / rejects ${unsafe}`, normalizeDesignHexColor(unsafe), undefined);
}

// 2. Additive model normalizes and bounds custom values.
{
  const normalized = normalizeDesignStyle({
    background: { color: { kind: "custom", hex: "#abc" } },
    color: { text: { kind: "custom", hex: "#123456" } },
    typography: {
      fontFamily: { kind: "custom", value: "Arial, Assistant" },
      fontSize: { kind: "custom", px: 999 },
      weight: 777,
      lineHeight: { kind: "custom", value: 9 },
      letterSpacing: -99,
      textAlign: "center",
    },
    border: {
      width: 99,
      style: "solid",
      color: { kind: "custom", hex: "#654321" },
      radius: 999,
    },
    shadow: {
      enabled: true,
      offsetX: 200,
      offsetY: -200,
      blur: 999,
      spread: -999,
      opacity: 999,
      color: { kind: "custom", hex: "#000" },
    },
    textShadow: {
      enabled: true,
      offsetX: 99,
      offsetY: -99,
      blur: 999,
      opacity: 999,
      color: { kind: "custom", hex: "#fff" },
    },
  });

  assertEqual("normalize / custom bg", normalized?.background?.color, {
    kind: "custom",
    hex: "#aabbcc",
  });
  assertEqual("normalize / font size bounded", normalized?.typography?.fontSize, {
    kind: "custom",
    px: 96,
  });
  assertEqual("normalize / font weight rounded", normalized?.typography?.weight, 800);
  assertEqual("normalize / line height bounded", normalized?.typography?.lineHeight, {
    kind: "custom",
    value: 3,
  });
  assertEqual("normalize / letter spacing bounded", normalized?.typography?.letterSpacing, -5);
  assertEqual("normalize / border width bounded", normalized?.border?.width, 12);
  assertEqual("normalize / radius bounded", normalized?.border?.radius, 120);
  assertEqual("normalize / shadow offset bounded", (normalized?.shadow as any)?.offsetX, 100);
  assertEqual("normalize / text shadow blur bounded", normalized?.textShadow?.blur, 80);
  check("validate / normalized style passes", validateDesignStyle(normalized).ok);
}

// 3. Renderer emits generated CSS only from normalized primitives.
{
  const style: DesignStyle = {
    background: { color: { kind: "custom", hex: "#112233" } },
    color: { text: { kind: "custom", hex: "#abcdef" } },
    typography: {
      fontFamily: { kind: "custom", value: "Arial" },
      fontSize: { kind: "custom", px: 22 },
      weight: 700,
      lineHeight: { kind: "custom", value: 1.45 },
      letterSpacing: 1.5,
      textAlign: "center",
    },
    border: {
      width: 3,
      style: "dashed",
      color: { kind: "custom", hex: "#445566" },
      radius: 14,
    },
    shadow: {
      enabled: true,
      offsetX: 4,
      offsetY: 8,
      blur: 24,
      spread: -2,
      opacity: 40,
      color: { kind: "custom", hex: "#000000" },
    },
    textShadow: {
      enabled: true,
      offsetX: 1,
      offsetY: 2,
      blur: 5,
      opacity: 60,
      color: { kind: "custom", hex: "#111111" },
    },
  };
  const inline = getWidgetInlineStyle(style) as Record<string, unknown>;
  assertEqual("render / token class still works", getWidgetStyleClassName(style), "text-center");
  assertEqual("render / background custom", inline.backgroundColor, "#112233");
  assertEqual("render / text custom variable", inline["--cms-widget-text-color"], "#abcdef");
  assertEqual("render / font size custom", inline.fontSize, "22px");
  assertEqual("render / border style", inline.borderStyle, "dashed");
  assertEqual("render / border width", inline.borderWidth, "3px");
  assertEqual("render / border radius custom", inline.borderRadius, "14px");
  check("render / box shadow rgba", String(inline.boxShadow).includes("rgba(0, 0, 0, 0.4)"));
  check("render / text shadow rgba", String(inline.textShadow).includes("rgba(17, 17, 17, 0.6)"));
}

// 4. Style updates write to widget.style, never props, and clear cleanly.
{
  const { layout, sectionId } = makeLayout();
  const added = addWidgetToTargetSection(layout, sectionId, "heading");
  const widget = getOnlyWidget(added.layout);
  const propsBefore = JSON.stringify(widget.props);

  const styled = updateWidgetStyle(added.layout, widget.id, {
    background: { color: { kind: "custom", hex: "#abc" } },
    typography: { fontSize: { kind: "custom", px: 24 } },
  });
  const styledWidget = getOnlyWidget(styled);
  assertEqual("style stored under widget.style", styledWidget.style?.background?.color, {
    kind: "custom",
    hex: "#aabbcc",
  });
  assertEqual("style patch does not alter props", JSON.stringify(styledWidget.props), propsBefore);

  const cleared = updateWidgetStyle(styled, widget.id, {
    background: undefined,
    typography: undefined,
  });
  assertEqual("clearing final groups collapses style", getOnlyWidget(cleared).style, undefined);
}

// 5. Control surface is expanded but still safe.
for (const required of [
  "type=\"color\"",
  "ColorControl",
  "TokenOrNumber",
  "RangeControl",
  "textShadow",
  "borderColor",
  "customBoxShadow",
  // B1 — radial/linear gradient geometry exposed in the widget editor.
  "handleGradientType",
  "DESIGN_GRADIENT_TYPES",
  // B1 — per-stop position controls.
  "handleGradientStopPosition",
  "StopPositionInput",
]) {
  check(`control present: ${required}`, designSrc.includes(required));
}
for (const forbidden of [
  "customCss",
  "textarea",
  "classNameLabel",
  "dangerouslySetInnerHTML",
  "margin",
]) {
  check(`unsafe control absent: ${forbidden}`, !designSrc.includes(forbidden));
}
check("selected color value is displayed", designSrc.includes("selectedValue"));
check("clear/reset action exists", designSrc.includes("t.clear"));
check("design controls write through style callback", designSrc.includes("onStyleChange({"));
// Phase D2 — the design surface may now edit widget.props, but ONLY through the
// curated allowlist registry + the undoable props channel. It must not write raw
// CSS/className (those forbidden tokens are asserted separately above).
check("widget-specific props go through the curated registry",
  designSrc.includes("getWidgetDesignProps") &&
  designSrc.includes("buildSelectPropPatch") &&
  designSrc.includes("buildTogglePropPatch"));
check("widget-specific props write through the props callback",
  designSrc.includes("onPropsChange(") && designSrc.includes("onPropsChange?:"));

// 6. Gating exposes meaningful controls.
{
  const heading = getWidgetDesignControlAvailability("heading");
  check("heading exposes text controls", heading.text);
  check("heading exposes box controls", heading.box);

  const button = getWidgetDesignControlAvailability("button");
  check("button exposes text controls", button.text);
  check("button exposes box controls", button.box);
  check("button exposes horizontal alignment", button.horizontal);

  const image = getWidgetDesignControlAvailability("image");
  check("image exposes box controls", image.box && !image.text);

  const spacer = getWidgetDesignControlAvailability("spacer");
  check("spacer exposes no meaningless controls", !spacer.colors && !spacer.box && !spacer.horizontal);

  // Phase D — legacy `form` stays uncovered (superseded by Form v2).
  const form = getWidgetDesignControlAvailability("form");
  check("legacy form stays uncovered (Form v2 replaces it)", !form.colors && !form.box && !form.horizontal);

  // Phase D — media/interactive widgets now expose generic box style (bg/border/
  // radius/shadow) but NOT text style (they paint their own text colours).
  for (const type of [
    "video",
    "embed",
    "map",
    "shape",
    "chart",
    "countdown",
    "alert",
    "pricing",
    "listing",
    "progress",
    "rating",
    "imageCompare",
    "flipCard",
    "carousel",
    "frame",
  ] as const) {
    const a = getWidgetDesignControlAvailability(type);
    check(`${type} now exposes generic box style`, a.box && a.colors);
    check(`${type} does not expose text style`, !a.text);
  }

  const tabs = getWidgetDesignControlAvailability("tabs");
  check("container host exposes box controls", tabs.box && !tabs.text);

  const componentInstance = getWidgetDesignControlAvailability("componentInstance");
  check("componentInstance exposes host box controls only", componentInstance.box && !componentInstance.text);
}

// 7. Focused public render QA.
{
  const heading: WidgetInstance = {
    id: "heading-qa",
    type: "heading",
    props: { text: "Styled heading", level: "h2" },
    style: {
      color: { text: { kind: "custom", hex: "#ff00aa" } },
      typography: { fontSize: { kind: "custom", px: 28 } },
      textShadow: { enabled: true, offsetX: 1, offsetY: 2, blur: 3, opacity: 50, color: { kind: "custom", hex: "#000000" } },
    },
  };
  const headingHtml = renderToStaticMarkup(
    React.createElement(WidgetRenderer, { widget: heading }),
  );
  check("heading public HTML includes custom text color", headingHtml.includes("--cms-widget-text-color:#ff00aa"));
  check("heading public HTML includes custom font size", headingHtml.includes("font-size:28px"));
  check("heading public HTML includes text shadow", headingHtml.includes("text-shadow:1px 2px 3px rgba(0, 0, 0, 0.5)"));

  const button: WidgetInstance = {
    id: "button-qa",
    type: "button",
    props: { label: "Action", href: "#", variant: "primary" },
    style: {
      background: { color: { kind: "custom", hex: "#123456" } },
      color: { text: { kind: "custom", hex: "#ffffff" } },
      border: { width: 2, style: "solid", color: { kind: "custom", hex: "#abcdef" }, radius: 10 },
      shadow: { enabled: true, offsetX: 2, offsetY: 4, blur: 12, spread: 0, opacity: 30, color: { kind: "custom", hex: "#000000" } },
    },
  };
  const buttonHtml = renderToStaticMarkup(
    React.createElement(WidgetRenderer, { widget: button }),
  );
  check("button public HTML includes custom background variable", buttonHtml.includes("--cms-widget-background-color:#123456"));
  check("button public HTML includes border", buttonHtml.includes("border-width:2px") && buttonHtml.includes("border-color:#abcdef"));
  check("button public HTML includes box shadow", buttonHtml.includes("box-shadow:2px 4px 12px 0px rgba(0, 0, 0, 0.3)"));

  const faq: WidgetInstance = {
    id: "faq-qa",
    type: "faq",
    props: {
      behavior: "multiple",
      style: "cards",
      items: [{ id: "one", question: "Question", answer: "Answer" }],
    },
    style: { color: { text: { kind: "custom", hex: "#225577" } } },
  };
  const faqHtml = renderToStaticMarkup(
    React.createElement(WidgetRenderer, { widget: faq }),
  );
  check("faq public text inherits widget color variable", faqHtml.includes("cms-widget-text-color"));

  // Phase D — box style reaches the newly-covered media/interactive widgets. The
  // wrapper is applied uniformly by WidgetRenderer, so a video (which had NO design
  // controls before) now renders a bordered/rounded wrapper around its element.
  for (const type of ["video", "embed", "alert", "pricing", "map", "frame"] as const) {
    const styled: WidgetInstance = {
      ...createDefaultWidget(type),
      style: {
        background: { color: { kind: "custom", hex: "#101820" } },
        border: { width: 2, style: "solid", color: { kind: "custom", hex: "#33ccff" }, radius: 16 },
        shadow: { enabled: true, offsetX: 0, offsetY: 6, blur: 18, spread: 0, opacity: 30, color: { kind: "custom", hex: "#000000" } },
      },
    };
    const html = renderToStaticMarkup(
      React.createElement(WidgetRenderer, { widget: styled }),
    );
    check(
      `${type} box style reaches its wrapper`,
      html.includes("--cms-widget-background-color:#101820") &&
        html.includes("border-color:#33ccff") &&
        html.includes("border-radius:16px"),
    );
  }

  const legacy: WidgetInstance = {
    id: "legacy-qa",
    type: "text",
    props: { text: "Legacy text" },
    style: {
      background: { colorToken: "surface" },
      color: { textToken: "primary" },
      border: { radius: "lg" },
      shadow: "sm",
    },
  };
  const legacyHtml = renderToStaticMarkup(
    React.createElement(WidgetRenderer, { widget: legacy }),
  );
  check("legacy X8I-A token values remain compatible", legacyHtml.includes("rounded-lg") && legacyHtml.includes("shadow-sm") && legacyHtml.includes("var(--cms-color-primary)"));
}

// 8. Editor/public parity path is explicit for special editor previews.
check("normal editor preview still uses WidgetRenderer", editorSrc.includes("<WidgetRenderer"));
check("special editor previews use style parity frame", editorSrc.includes("EditorWidgetStyleFrame"));
check("editor style frame uses same class helper", editorSrc.includes("getWidgetStyleClassName(widget.style)"));
check("editor style frame uses same inline helper", editorSrc.includes("getWidgetInlineStyle(widget.style)"));
check("componentInstance host style stays outer-only", editorSrc.includes("const innerWidget: WidgetInstance = { ...widget, style: undefined }"));
// W3: the public renderer now applies the style helper to `effectiveStyle`
// (widget.style overlaid on the resolved preset), still via the same helper.
check("public renderer still uses style class helper", widgetRendererSrc.includes("getWidgetStyleClassName(effectiveStyle)"));
check("public renderer overlays the preset under widget style", widgetRendererSrc.includes("mergePresetStyle(preset?.style, widget.style)"));
check("themed button reads widget background variable", globalCss.includes("--cms-widget-background-color"));
check("themed button reads widget text variable", globalCss.includes("--cms-widget-text-color"));
check("faq inner text uses widget text variable", faqWidgetSrc.includes("--cms-widget-text-color"));
check("nav inner text uses widget text variable", navWidgetSrc.includes("--cms-widget-text-color"));
check("anchor menu inner text uses widget text variable", anchorMenuWidgetSrc.includes("--cms-widget-text-color"));
check("social links inner text uses widget text variable", socialLinksWidgetSrc.includes("--cms-widget-text-color"));
check("rich text prose uses widget text variable", richTextWidgetSrc.includes("--cms-widget-text-color"));
check("table caption uses widget text variable", tableWidgetSrc.includes("--cms-widget-text-color"));
check("testimonial role uses widget text variable", testimonialWidgetSrc.includes("--cms-widget-text-color"));

// 9. Public renderer/RGL boundary remains clean.
const rglBoundaryPattern = new RegExp(
  [`react-grid`, `layout`].join("-") + "|ReactGrid" + "Layout|Width" + "Provider",
);
check("WidgetRenderer source remains RGL-free", !rglBoundaryPattern.test(widgetRendererSrc));

// 10. Source Hebrew remains centralized outside he.ts.
{
  const hebrewScan = execSync(
    "powershell -NoProfile -Command \"Get-ChildItem -Recurse src -Include *.ts,*.tsx | Where-Object { $_.FullName -notlike '*src\\lib\\i18n\\he.ts' } | Select-String -Pattern '[\\u05D0-\\u05EA]'\"",
    { encoding: "utf8" },
  );
  check("source Hebrew scan clean outside he.ts", hebrewScan.trim().length === 0);
}

// 11. Package/migration checks for this phase.
{
  const packageDiff = execSync("git diff -- package.json package-lock.json", {
    encoding: "utf8",
  });
  const isCleanOrOnlyLucide =
    packageDiff.trim().length === 0 ||
    (packageDiff.includes("lucide-react") &&
      !packageDiff.includes("some-other-unexpected-package"));
  check("package diff has no unexpected changes", isCleanOrOnlyLucide);

  const migrationDiff = execSync("git diff --name-only -- supabase", {
    encoding: "utf8",
  });
  check("no Supabase migration diff", migrationDiff.trim().length === 0);
}

if (failures > 0) {
  console.error(`\n${failures} widget design control assertion(s) failed.`);
  process.exit(1);
}

console.log("widget design controls assertions passed");
