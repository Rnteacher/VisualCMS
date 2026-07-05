/**
 * editor-ux-correction.assertions — source-level wiring guards for the Editor
 * UX Architecture Correction pass (2026-07-01).
 *
 * Text/import checks (cheap, deterministic) that the correction wiring stays in
 * place, so a future refactor can't silently regress:
 *   P1 — canvas duplicate/delete route through the DISCRETE id-based hook actions
 *        and delete is immediate (no window.confirm).
 *   P2 — the inline editor no longer hardcodes a plain white/black textbox and
 *        applies the widget's presentation instead.
 *   P3 — the floating toolbar exposes an "advanced" action wired to open Advanced.
 *
 * Run: npx tsx src/components/admin/pages/visual-editor/editor-ux-correction.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}
function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

console.log("editor-ux-correction assertions");

const HOOK = "src/components/admin/pages/visual-editor/usePageEditorState.ts";
const SECTION_EDITOR = "src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx";
const GRID_EDITOR = "src/components/admin/pages/visual-editor/GridVisualEditor.tsx";
const SHELL = "src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx";
const INSPECTOR = "src/components/admin/pages/visual-editor/shell/EditorRightInspector.tsx";
const TOOLBAR = "src/components/admin/pages/visual-editor/WidgetFloatingToolbar.tsx";
const INLINE = "src/components/admin/pages/visual-editor/InlineTextEditable.tsx";

// ── P1: discrete, undoable, no-confirm canvas duplicate/delete ───────────────
{
  const hook = read(HOOK);
  check("hook exposes duplicateWidgetById", /function\s+duplicateWidgetById\b/.test(hook));
  check("hook exposes deleteWidgetById", /function\s+deleteWidgetById\b/.test(hook));
  check("hook exports the id-based actions",
    /\bduplicateWidgetById\b/.test(hook.split("return {")[1] ?? "") &&
    /\bdeleteWidgetById\b/.test(hook.split("return {")[1] ?? ""));
  // Delete must be immediate everywhere now — no confirm dialog anywhere in the hook.
  check("hook no longer calls window.confirm for widget delete",
    !/confirmMessages\.deleteWidget/.test(hook) && !/window\.confirm\([^)]*deleteWidget/.test(hook));

  const section = read(SECTION_EDITOR);
  check("section editor accepts onDuplicateWidget/onDeleteWidget props",
    /onDuplicateWidget\?/.test(section) && /onDeleteWidget\?/.test(section));
  check("section editor prefers the discrete duplicate callback",
    /if\s*\(onDuplicateWidget\)\s*\{/.test(section));
  check("section editor prefers the discrete delete callback",
    /if\s*\(onDeleteWidget\)\s*\{/.test(section));

  const grid = read(GRID_EDITOR);
  check("GridVisualEditor threads onDuplicateWidget", /onDuplicateWidget=\{onDuplicateWidget\}/.test(grid));
  check("GridVisualEditor threads onDeleteWidget", /onDeleteWidget=\{onDeleteWidget\}/.test(grid));

  const shell = read(SHELL);
  check("shell wires the id-based hook actions to the canvas",
    /onDuplicateWidget=\{handleDuplicateWidgetById\}/.test(shell) &&
    /onDeleteWidget=\{handleDeleteWidgetById\}/.test(shell));
}

// ── P2: inline editing preserves the widget's design ─────────────────────────
{
  const inline = read(INLINE);
  check("inline editor accepts a presentation className", /presentationClassName/.test(inline));
  check("inline editor no longer hardcodes a white textbox", !/bg-white/.test(inline));
  check("inline editor no longer hardcodes 16px black text",
    !/text-base leading-7 text-zinc-900/.test(inline));
  check("inline editor uses a transparent background (wrapper shows through)",
    /bg-transparent/.test(inline));

  const section = read(SECTION_EDITOR);
  check("canvas passes presentation into the inline editor",
    /presentationClassName=\{getInlineTextPresentation/.test(section));
  check("inline editor is wrapped in the widget style frame",
    /<EditorWidgetStyleFrame widget=\{widget\}>[\s\S]*<InlineTextEditable/.test(section));
}

// ── P3: floating toolbar "Advanced" opens the inspector Advanced tab ─────────
{
  const toolbar = read(TOOLBAR);
  check("toolbar renders an onAdvanced action", /onAdvanced/.test(toolbar));
  const section = read(SECTION_EDITOR);
  check("toolbar advanced is wired to onOpenAdvanced", /onAdvanced=\{\(\) => onOpenAdvanced/.test(section));
  const shell = read(SHELL);
  check("shell bumps openAdvancedSignal on advanced", /setOpenAdvancedSignal\(\(n\) => n \+ 1\)/.test(shell));
  const inspector = read(INSPECTOR);
  check("inspector jumps to Advanced tab (index 2) on signal",
    /openAdvancedSignal/.test(inspector) && /setActiveTab\(2\)/.test(inspector));
}

// ── Phase A: canvas actions fire on REAL clicks (RGL drag-cancel) ────────────
{
  const section = read(SECTION_EDITOR);
  check("RGL dragConfig excludes interactive chrome via cancel selector",
    /dragConfig=\{\{\s*enabled:\s*true,\s*cancel:\s*"\[data-no-drag\]"\s*\}\}/.test(section));
  check("grid items expose data-widget-id (for scroll-into-view + real-pointer QA)",
    /data-widget-id=\{item\.i\}/.test(section));
  check("selected widget is scrolled into view (rescues off-screen duplicate)",
    /scrollIntoView\(\{ block: "nearest"/.test(section));

  check("floating toolbar is tagged data-no-drag", /data-no-drag/.test(read(TOOLBAR)));
  check("context menu is tagged data-no-drag",
    /data-no-drag/.test(read("src/components/admin/pages/visual-editor/WidgetContextMenu.tsx")));
  check("inline text editor is tagged data-no-drag", /data-no-drag/.test(read(INLINE)));

  // Actions fire on pointerdown (reliably hits the button) — not on a `click`
  // that the down/up target-drift + RGL suppression can destroy. The `pd(run)`
  // helper wraps pointerdown with preventDefault + stopPropagation + run().
  check("toolbar buttons act on onPointerDown via pd() helper",
    /function pd\(run[\s\S]*?\.preventDefault\(\)[\s\S]*?run\(\)/.test(read(TOOLBAR)) &&
    /onPointerDown=\{pd\(/.test(read(TOOLBAR)));
  check("context menu items act on onPointerDown",
    /onPointerDown=\{\(e\) => \{[\s\S]*onAction\(item\.action\)/.test(
      read("src/components/admin/pages/visual-editor/WidgetContextMenu.tsx")));
}

// ── Phase B: on-canvas editing — image (re)pick + discrete props update ──────
{
  const hook = read(HOOK);
  check("hook exposes updateWidgetPropsById", /function\s+updateWidgetPropsById\b/.test(hook));
  check("hook exports updateWidgetPropsById",
    /\bupdateWidgetPropsById\b/.test(hook.split("return {")[1] ?? ""));

  const section = read(SECTION_EDITOR);
  check("section editor accepts onUpdateWidgetProps", /onUpdateWidgetProps\?/.test(section));
  check("double-click on an image opens the media picker",
    /widget\.type === "image" && onUpdateWidgetProps/.test(section));
  check("image pick writes mediaAssetId via the discrete props update",
    /onUpdateWidgetProps\?\.\(mediaPickWidgetId, \{ mediaAssetId: asset\.id \}\)/.test(section));
  check("section editor renders the shared MediaAssetPickerModal", /MediaAssetPickerModal/.test(section));

  const shell = read(SHELL);
  check("shell wires updateWidgetPropsById to the canvas",
    /onUpdateWidgetProps=\{handleUpdateWidgetPropsById\}/.test(shell));
}

// ── Phase C: icon-first contextual design toolbar ───────────────────────────
{
  const hook = read(HOOK);
  check("hook exposes updateWidgetStyleById + updateWidgetPresetById",
    /function\s+updateWidgetStyleById\b/.test(hook) && /function\s+updateWidgetPresetById\b/.test(hook));
  check("hook exports the id-based style/preset ops",
    /\bupdateWidgetStyleById\b/.test(hook.split("return {")[1] ?? "") &&
    /\bupdateWidgetPresetById\b/.test(hook.split("return {")[1] ?? ""));

  const shell = read(SHELL);
  check("shell wires style/preset ops to the canvas",
    /onUpdateWidgetStyle=\{handleUpdateWidgetStyleById\}/.test(shell) &&
    /onUpdateWidgetPreset=\{handleUpdateWidgetPresetById\}/.test(shell));

  const toolbar = read(TOOLBAR);
  check("toolbar consumes the pure quick-style builders",
    /editor-quick-style/.test(toolbar) &&
    /setQuickTextColor/.test(toolbar) && /setQuickBackgroundColor/.test(toolbar) && /setQuickTextAlign/.test(toolbar));
  check("toolbar has typography + border + shadow controls too",
    /setQuickFontToken/.test(toolbar) && /setQuickFontSize/.test(toolbar) && /setQuickFontWeight/.test(toolbar) &&
    /setQuickRadius/.test(toolbar) && /setQuickBorderWidth/.test(toolbar) && /setQuickBorderStyle/.test(toolbar) &&
    /setQuickShadow/.test(toolbar));
  check("toolbar renders TypographyPopover / BorderPopover / ShadowPopover",
    /TypographyPopover/.test(toolbar) && /BorderPopover/.test(toolbar) && /ShadowPopover/.test(toolbar));
  check("toolbar renders design-control popovers", /createPortal/.test(toolbar) && /data-widget-toolbar-popover/.test(toolbar));
  check("toolbar gates controls by widget design availability",
    /getWidgetDesignControlAvailability/.test(toolbar));
  check("toolbar design buttons also act on pointerdown", /onPointerDown/.test(toolbar) && !/onClick=\{\(\) => onPick/.test(toolbar));

  const section = read(SECTION_EDITOR);
  check("section editor passes widget + style/preset callbacks to the toolbar",
    /<WidgetFloatingToolbar[\s\S]*widget=\{widget\}[\s\S]*onStyleChange=/.test(section));
}

// ── Inspector Design tab trim: compact drops toolbar-duplicated controls ─────
{
  const dc = read("src/components/admin/pages/inspector/design/WidgetDesignControls.tsx");
  check("WidgetDesignControls accepts a `compact` prop", /compact\?:\s*boolean/.test(dc) && /compact = false/.test(dc));
  check("compact hides the preset group", /!compact && presets\.length/.test(dc));
  check("compact hides the solid text + bg color controls",
    /availability\.box && !compact/.test(dc) && /availability\.text && !compact/.test(dc));
  check("compact keeps gradient (advanced) even when trimmed",
    /availability\.colors && \(!compact \|\| availability\.box\)/.test(dc));
  check("compact hides the duplicated text-align + shadow-token selects",
    (dc.match(/\{!compact \? \(/g) ?? []).length >= 2);
  check("compact shows a hint pointing to the toolbar", /t\.toolbarHint/.test(dc));

  const inspector = read(INSPECTOR);
  check("inspector threads designCompact into WidgetDesignControls",
    /compact=\{designCompact\}/.test(inspector));
  const shell = read(SHELL);
  // Exactly one inspector (the top-level one) is designCompact; the nested one is not.
  check("only the top-level inspector is designCompact (nested keeps full controls)",
    (shell.match(/designCompact/g) ?? []).length === 1);
}

// ── Phase D: media/interactive widgets gain generic wrapper box style ────────
{
  const dc = read("src/components/admin/pages/inspector/design/WidgetDesignControls.tsx");
  // The box-style set now includes the previously-uncovered media/interactive
  // widgets, so their inspector + floating toolbar expose bg/border/radius/shadow.
  const boxSet = dc.split("BOX_STYLE_WIDGET_TYPES")[1] ?? "";
  const header = boxSet.indexOf("]);");
  const boxBlock = header >= 0 ? boxSet.slice(0, header) : boxSet;
  for (const type of [
    "video", "embed", "map", "shape", "chart", "countdown", "alert",
    "pricing", "listing", "progress", "rating", "imageCompare", "flipCard",
    "carousel", "frame",
  ]) {
    check(`box-style set now covers ${type}`, new RegExp(`"${type}"`).test(boxBlock));
  }
  // Kept out on purpose: spacer is frame-size-driven; form is superseded by Form v2.
  check("spacer stays out of box-style set", !/"spacer"/.test(boxBlock));
  check("legacy form stays out of box-style set", !/"form"/.test(boxBlock));
  // Text style deliberately NOT widened — these widgets paint their own text.
  const textSet = dc.split("TEXT_STYLE_WIDGET_TYPES")[1]?.split("]);")[0] ?? "";
  check("media widgets are not given text style", !/"video"/.test(textSet) && !/"alert"/.test(textSet));
}

// ── Phase D2: widget-specific content props surfaced AS design controls ──────
{
  const dc = read("src/components/admin/pages/inspector/design/WidgetDesignControls.tsx");
  check("Design tab accepts an onPropsChange callback", /onPropsChange\?:/.test(dc));
  check("Design tab pulls widget-specific props from the curated registry",
    /getWidgetDesignProps\(widget\.type\)/.test(dc));
  check("widget-specific writes go through the allowlist builders",
    /buildSelectPropPatch/.test(dc) && /buildTogglePropPatch/.test(dc) && /buildNumberPropPatch/.test(dc));
  check("widget-specific group renders even in compact mode (not toolbar-duplicated)",
    /designProps\.length > 0 && onPropsChange/.test(dc) && !/compact.*designProps/.test(dc));

  const inspector = read(INSPECTOR);
  check("inspector threads the props channel into the Design tab",
    /onPropsChange=\{onChange\}/.test(inspector));
}

// ── Phase D3b: widget-specific props surfaced in the floating toolbar ─────────
{
  const toolbar = read(TOOLBAR);
  check("toolbar accepts an onPropsChange callback", /onPropsChange\?:/.test(toolbar));
  check("toolbar pulls widget-specific props from the curated registry",
    /getWidgetDesignProps\(widget\.type\)/.test(toolbar));
  check("toolbar renders a WidgetPropsPopover",
    /WidgetPropsPopover/.test(toolbar) && /key === "widgetProps"/.test(toolbar));
  check("toolbar props popover writes through the same allowlist builders",
    /buildSelectPropPatch/.test(toolbar) && /buildTogglePropPatch/.test(toolbar) && /buildNumberPropPatch/.test(toolbar));
  check("toolbar props popover buttons keep the pointerdown discipline (via PopChip)",
    /<PopChip/.test(toolbar) && !/onClick=\{\(\) => onChange/.test(toolbar));

  const section = read(SECTION_EDITOR);
  check("section editor binds toolbar onPropsChange to updateWidgetProps",
    /onPropsChange=\{[\s\S]*onUpdateWidgetProps[\s\S]*\(item\.i, patch\)/.test(section));
}

// ── Theme-token preview: editor canvas exposes --cms-* so token colors preview ─
for (const editorPagePath of [
  "src/app/admin/pages/[pageId]/editor/page.tsx",
  "src/app/admin/components/[componentId]/page.tsx",
]) {
  const src = read(editorPagePath);
  const name = editorPagePath.includes("components") ? "component editor" : "page editor";
  check(`${name} loads the site theme`, /getSiteTheme\(/.test(src));
  check(`${name} builds the theme CSS vars`, /buildCssVars\(/.test(src));
  check(`${name} wraps so theme tokens cascade (display:contents + vars)`,
    /display:\s*"contents"[\s\S]*\.\.\.themeVars/.test(src));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-ux-correction assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-ux-correction assertions passed.");
