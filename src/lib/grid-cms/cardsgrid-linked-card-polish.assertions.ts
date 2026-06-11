/**
 * X7N-F — CardsGrid linked/local QA & polish assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/cardsgrid-linked-card-polish.assertions.ts
 *
 * Focuses on the X7N-F additions: the card-gated editor resolver route, the
 * live-resolve wiring (picker → editor preview map without save+reload), sealed
 * linked previews, and the inspector UX — while re-affirming the X7N-E
 * invariants that must not regress.
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDefaultWidget } from "./defaults";
import { widgetRegistry } from "./widgets";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { getAllowedWidgetTypes } from "./design-unit-profiles";
import { isPageLinkedComponentCategory } from "./linked-component-insertion-policy";
import {
  addCardsGridCard,
  deepCloneCardsGridProps,
  linkCardsGridCardToSource,
  normalizeCardsGridProps,
  updateCardsGridCardSection,
  setCardsGridCardComponent,
  setCardsGridCardMode,
} from "./cardsgrid-widgets";
import { findDisallowedCardSourceEdges } from "./containment-policy";
import { CardsGridWidget } from "./renderer/widgets/CardsGridWidget";
import { he } from "@/lib/i18n/he";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { CardsGridWidgetProps, GridSection } from "./schema";

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const read = (p: string) => readFileSync(p, "utf8");

console.log("cardsgrid-linked-card-polish (X7N-F) assertions");

// --- A. Live preview gap is editor-state only (not a renderer/route bug) ----
{
  // The public renderer + route validation already resolve linked cards; the
  // X7N-F fix is purely editor-state. Confirm the resolver route exists and is
  // card-gated, and that the editor wires a resolve callback.
  const route = read("src/app/admin/components/card-preview-source/[componentId]/route.ts");
  check("2. resolver route gates category card", route.includes(".category") && route.includes('"card"'));
  check("3/4. resolver route requires published + non-archived", route.includes('"published"') && route.includes("isArchived"));
  check("5/6. resolver route returns 'not found' for non-card/draft/archived", route.includes("component_not_found"));
  check("7. resolver route returns only component + mediaAssets (no service fields)", route.includes("component,") && route.includes("mediaAssets") && !/SUPABASE|service[_-]?role|secret/i.test(route));
}

// --- B. Live-resolve wiring (picker → editor preview map) -------------------
{
  const editor = read("src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx");
  check("1. editor defines resolveLinkedCardSource", editor.includes("resolveLinkedCardSource"));
  check("1b. editor resolver hits the card-preview-source route", editor.includes("/admin/components/card-preview-source/"));
  check("1c. editor merges into resolvedReusableComponents (no reload)", /resolveLinkedCardSource[\s\S]*setResolvedReusableComponents/.test(editor));
  check("1d. editor passes onResolveLinkedCardSource to inspector", editor.includes("onResolveLinkedCardSource={resolveLinkedCardSource}"));

  const inspector = read("src/components/admin/pages/visual-editor/shell/EditorRightInspector.tsx");
  check("1e. EditorRightInspector threads onResolveLinkedCardSource", inspector.includes("onResolveLinkedCardSource"));

  // pages/WidgetPropsEditor.tsx re-exports the real dispatcher in inspector/.
  const propsEditor = read("src/components/admin/pages/inspector/WidgetPropsEditor.tsx");
  check("1f. WidgetPropsEditor maps onResolveLinkedCardSource → onResolveSource", propsEditor.includes("onResolveSource={onResolveLinkedCardSource}"));

  const content = read("src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx");
  check("1g. picker calls onResolveSource on selection", /onResolveSource\?\.\(value\)/.test(content));
  check("1h. content editor resolves unresolved linked cards via effect", content.includes("unresolvedLinkedIds"));
}

// --- C. Sealed linked preview (no local editability of Card internals) ------
{
  const editor = read("src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx");
  // Linked cards are filtered out of the nested-editable panel set, so their
  // internals can never be entered/selected from the CardsGrid local scope.
  check("8/9. linked cards excluded from nested-editable panels", editor.includes('filter((card) => card.mode !== "linkedCard")'));

  const cardsGridSrc = read("src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx");
  check("linked preview rendered from resolved map (sealed, read-only)", cardsGridSrc.includes("reusableComponents") && cardsGridSrc.includes("layoutJson"));
  check("CardsGridWidget exposes no editor selection handlers", !/onSelect|onClickWidget|data-editable/.test(cardsGridSrc));
}

// --- D. Inspector UX strings (badge / sealed / unresolved) ------------------
{
  const linked = he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid.linkedCard;
  check("linkedBadge string present", typeof linked.linkedBadge === "string" && linked.linkedBadge.length > 0);
  check("sealedNote string present", typeof linked.sealedNote === "string" && linked.sealedNote.length > 0);
  check("unresolvedSource string present", typeof linked.unresolvedSource === "string" && linked.unresolvedSource.length > 0);
  const content = read("src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx");
  // X7N-G reframed the badge to a Card-source badge; unresolved note retained.
  check("D. content editor shows source badge + unresolved note", content.includes("sourceBadge") && content.includes("unresolvedSource"));
  check("D. content editor shows the sealed-source note", content.includes("sealedNote"));
}

// --- E. equal-height / empty-slot polish ------------------------------------
{
  const map: ReusableComponentMap = {
    "card-x": {
      id: "card-x", siteId: "s", name: "Card X", category: "card",
      layoutJson: [sectionWithButton()], status: "published", version: 1,
      isArchived: false, createdAt: "2026-01-01", updatedAt: "2026-01-01",
    },
  };
  const props: CardsGridWidgetProps = {
    columns: 3, gap: "md", cardAspect: "equal",
    cards: [
      { id: "local-1", title: "Local", mode: "local", sections: (createDefaultWidget("cardsGrid").props as CardsGridWidgetProps).cards[0].sections },
      { id: "linked-1", title: "Linked", mode: "linkedCard", componentId: "card-x", sections: [] },
      { id: "missing", title: "Missing", mode: "linkedCard", componentId: "nope", sections: [] },
    ],
  };
  const html = renderToStaticMarkup(createElement(CardsGridWidget, { props, reusableComponents: map }));
  check("E. equal-height applies h-full to every card", (html.match(/h-full/g) ?? []).length >= 3);
  check("E. local + linked cards share one grid (3 articles)", (html.match(/<article/g) ?? []).length === 3);
  check("E. missing linked slot renders minimal (no broken/error text)", !/undefined|NaN|\[object Object\]/.test(html));
  check("15. public renderer RGL-free", !RGL_RE.test(html));
  check("16. public linked Card link interactive", html.includes('href="https://ex.test/cta"'));
}

// --- F. Regression: storage / containment invariants unchanged --------------
{
  // 12. editing one local card preserves a sibling linked componentId.
  const props: CardsGridWidgetProps = {
    columns: 2, gap: "md", cardAspect: "auto",
    cards: [
      { id: "local-1", title: "Local", mode: "local", sections: [sectionWithButton()] },
      { id: "linked-1", title: "Linked", mode: "linkedCard", componentId: "card-x", sections: [] },
    ],
  };
  const edited = updateCardsGridCardSection(props, "local-1", sectionWithButton());
  check("12. editing a local card preserves sibling linked componentId", edited.cards.find((c) => c.id === "linked-1")?.componentId === "card-x");

  // 13. duplicate preserves linked componentId + regenerates card ids.
  const cloned = deepCloneCardsGridProps(props);
  check("13. duplicate preserves linked componentId + new ids", cloned.cards[1].componentId === "card-x" && cloned.cards[1].id !== props.cards[1].id);

  // 19. Card source restrictions still enforced.
  const badCard = [{ ...sectionWithButton(), widgets: [{ id: "cg", type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }];
  check("19. Card source with cardsGrid still flagged", findDisallowedCardSourceEdges(badCard).length > 0);

  // setCardsGridCardComponent still clears/sets only the targeted linked card.
  const repl = setCardsGridCardComponent(props, "linked-1", "card-y");
  check("setCardsGridCardComponent updates only the targeted card", repl.cards[1].componentId === "card-y" && repl.cards[0].mode === "local");

  // 17. Card not in page linked-components panel.
  check("17. Card category excluded from page linked-components", !isPageLinkedComponentCategory("card"));
  // 18. Tabs/Accordion nested palettes leaf-only.
  for (const c of ["tabs", "accordion"]) {
    check(`18. ${c} nested palette excludes componentInstance + cardsGrid`, !getAllowedNestedWidgetTypes(c).includes("componentInstance") && !getAllowedNestedWidgetTypes(c).includes("cardsGrid"));
  }
  // 20. legacy cards unchanged.
  check("20. legacy cards widget still registered", "cards" in widgetRegistry);

  // 24. RGL boundary: new/edited files RGL-free.
  for (const f of [
    "src/app/admin/components/card-preview-source/[componentId]/route.ts",
    "src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx",
    "src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx",
  ]) {
    check(`24. ${f} does not import RGL`, !RGL_RE.test(read(f)));
  }
}

// --- G. X7N-G — Card-source-only direction in the CardsGrid inspector -------
{
  const content = read("src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx");
  const linked = he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid.linkedCard;

  // J6. The UI no longer presents Local vs Linked as two equally-primary modes:
  // the segmented equal-mode toggle is GONE.
  check("J6. equal-mode Local/Linked toggle removed", !content.includes('aria-label={linkedT.modeLabel}') && !content.includes("linkedT.modeLocal") && !content.includes("linkedT.modeLinked"));

  // Card source selection is the primary path (intro + choose/change source).
  check("G. source-first intro shown above card list", content.includes("linkedT.sourceIntro"));
  check("G. choose/change Card source is the primary action", content.includes("linkedT.chooseSource") && content.includes("linkedT.changeSource"));
  check("G. source badge shown for source cards", content.includes("linkedT.sourceBadge"));
  check("G. create-source hint shown when no source selected", content.includes("linkedT.createSourceHint"));

  // 7. Existing local cards remain supported: legacy note + Edit-content kept,
  //    gated to local mode only.
  check("J7. legacy/local cards keep a transitional note", content.includes("linkedT.legacyLocalNote") && content.includes("linkedT.legacyLocalBadge"));
  check("J7. legacy/local cards keep Edit-content nested entry", content.includes("cardsGridT.editContent") && content.includes("onEnterNestedPanelEdit"));

  // New strings present.
  check("G. sourceIntro string present", typeof linked.sourceIntro === "string" && linked.sourceIntro.length > 0);
  check("G. legacyLocalNote string present", typeof linked.legacyLocalNote === "string" && linked.legacyLocalNote.length > 0);
  check("G. createSourceHint string present", typeof linked.createSourceHint === "string" && linked.createSourceHint.length > 0);

  // Empty insertable-card state still has clear, actionable copy.
  check("G. empty insertable-card state has actionable hint", content.includes("noInsertableHint"));

  // 3/4. The page-editor path threads onResolveSource / resolveLinkedCardSource.
  const propsEditor = read("src/components/admin/pages/inspector/WidgetPropsEditor.tsx");
  check("Fix-3. WidgetPropsEditor → CardsGridContentEditor passes onResolveSource", propsEditor.includes("onResolveSource={onResolveLinkedCardSource}"));
  const shell = read("src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx");
  check("Fix-4. page editor inspector receives resolveLinkedCardSource", shell.includes("onResolveLinkedCardSource={resolveLinkedCardSource}"));
  const pageShell = read("src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx");
  check("Fix-4b. page shell passes reusableComponents to the editor", pageShell.includes("reusableComponents={reusableComponents}"));

  // Persist semantics: switching local→linkedCard + assigning a source yields
  // mode "linkedCard" + componentId; switching back to local clears componentId.
  const base = normalizeCardsGridProps({ cards: [{ id: "c1", title: "T", sections: [] }] });
  const linkedNow = setCardsGridCardComponent(setCardsGridCardMode(base, "c1", "linkedCard"), "c1", "card-z");
  check("Fix-D. switch→linkedCard + assign id ⇒ mode+componentId persisted", linkedNow.cards[0].mode === "linkedCard" && linkedNow.cards[0].componentId === "card-z");
  const backLocal = setCardsGridCardMode(linkedNow, "c1", "local");
  check("Fix-D. switch→local ⇒ mode local + componentId cleared", backLocal.cards[0].mode === "local" && backLocal.cards[0].componentId === undefined);
}

function sectionWithButton(): GridSection {
  const button = { id: `b-${Math.random().toString(36).slice(2, 7)}`, type: "button", props: { label: "CTA", href: "https://ex.test/cta", variant: "primary", size: "md" } };
  return {
    id: `s-${Math.random().toString(36).slice(2, 7)}`,
    type: "gridSection",
    settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [button] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: button.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }],
      tablet: [{ widgetId: button.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
      mobile: [{ widgetId: button.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    },
  };
}

// --- H. X7N-Fix-2 — legacy `cards` vs `cardsGrid` are impossible to confuse ---
{
  const labels = he.admin.pages.detail.structuredEditor.widgetLabels;
  const descriptions = he.admin.pages.detail.structuredEditor.widgetDescriptions;
  const cardsT = he.admin.pages.detail.structuredEditor.widgetEditor.cards;
  const termSimple = "\u05e4\u05e9\u05d5\u05d8";
  const termOld = "\u05d9\u05e9\u05df";
  const termFixed = "\u05e7\u05d1\u05d5\u05e2";
  const termLocal = "\u05de\u05e7\u05d5\u05de\u05d9";
  const termLinked = "\u05de\u05e7\u05d5\u05e9\u05e8";
  const termCardSource = "\u05de\u05e7\u05d5\u05e8 \u05db\u05e8\u05d8\u05d9\u05e1";
  const cardsGridLabelText = "\u05d2\u05e8\u05d9\u05d3 \u05db\u05e8\u05d8\u05d9\u05e1\u05d9\u05dd";

  // F1. Distinct palette labels. (Cast to string: the literal types are known
  // distinct at compile time; we assert the runtime values stay distinct.)
  const cardsLabel: string = labels.cards;
  const cardsGridLabel: string = labels.cardsGrid;
  check("F1. legacy cards label differs from cardsGrid label", cardsLabel !== cardsGridLabel);
  check("F1b. labels do not share an identical phrase", cardsLabel.trim() !== cardsGridLabel.trim() && cardsLabel.length > 0 && cardsGridLabel.length > 0);

  // F2. Legacy description signals simple/legacy/static behavior.
  check("F2. cards description mentions simple/legacy/fixed behavior", [termSimple, termOld, termFixed].some((term) => descriptions.cards.includes(term)));

  // F3. CardsGrid description signals local / linked capability.
  check("F3. cardsGrid description mentions local + linked source", descriptions.cardsGrid.includes(termLocal) && descriptions.cardsGrid.includes(termLinked));

  // F4. cardsGrid is a real palette tile AND allowed for page/component.
  const sidebar = read("src/components/admin/pages/visual-editor/shell/EditorLeftSidebar.tsx");
  check("F4. EditorLeftSidebar registers a cardsGrid palette tile", /type:\s*"cardsGrid"/.test(sidebar));
  check("F4b. cardsGrid description remains centralized metadata", typeof descriptions.cardsGrid === "string" && descriptions.cardsGrid.length > 0);
  check("F4c. palette search still matches description metadata", sidebar.includes("matchesDescription"));
  check("F4d. compact tile exposes descriptions through title", sidebar.includes("title={legacyHint ? `${description}\\n\\n${legacyHint}` : description}"));
  for (const kind of ["page", "component"] as const) {
    check(`F4e. ${kind} profile allows cardsGrid`, getAllowedWidgetTypes(kind).includes("cardsGrid"));
  }

  // F5. cardsGrid stays out of nested container palettes (covered above, re-assert).
  for (const c of ["tabs", "accordion", "cardsGrid"] as const) {
    check(`F5. nested ${c} palette excludes cardsGrid`, !getAllowedNestedWidgetTypes(c).includes("cardsGrid"));
  }

  // F6. Legacy `cards` remains registered + valid.
  check("F6. cards widget still registered", widgetRegistry.cards?.type === "cards");
  const legacyCards = createDefaultWidget("cards");
  check("F6b. createDefaultWidget('cards') produces a cards widget", legacyCards.type === "cards");

  // F7. CardsGrid inspector keeps the advanced title; X7N-G reframed the body
  // to Card-source-first (no equal-mode toggle).
  const gridEditor = read("src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx");
  check("F7. CardsGridContentEditor uses Card-source selection (no equal-mode toggle)", gridEditor.includes("linkedT.chooseSource") && !gridEditor.includes("linkedT.modeLocal"));
  check("F7b. cardsGrid inspector title matches the advanced grid label", labels.cardsGrid === cardsGridLabelText);
  check("F7c. cardsGrid source intro present", he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid.linkedCard.sourceIntro.includes(termCardSource));

  // F8. Legacy cards inspector includes the clarification note + linked hint.
  const legacyEditor = read("src/components/admin/pages/inspector/widget-editors/CardsContentEditor.tsx");
  check("F8. legacy cards editor renders legacyNote", legacyEditor.includes("t.legacyNote"));
  check("F8b. legacy cards editor renders linkedHint", legacyEditor.includes("t.linkedHint"));
  check("F8c. legacyNote text points to cardsGrid label", cardsT.legacyNote.includes(cardsGridLabelText) && cardsT.linkedHint.includes(cardsGridLabelText));
}

// --- I. X7N-G — editor/public render parity + Card-source-only defaults ------
{
  const sectionEditor = read("src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx");

  // J1. Editor host preview is fed the resolved reusable-component map.
  check("J1. editor passes reusableComponents to CardsGrid preview", sectionEditor.includes("reusableComponents={reusableComponents}"));
  // J3. Editor preview renders the SAME public CardsGridWidget (no bespoke grid).
  check("J3. editor imports the public CardsGridWidget", sectionEditor.includes('import { CardsGridWidget }'));
  check("J3. EditorCardsGridPreview renders <CardsGridWidget", /EditorCardsGridPreview[\s\S]{0,600}<CardsGridWidget/.test(sectionEditor));
  check("J3b. bespoke per-card section loop removed from editor preview", !sectionEditor.includes("card.sections.map"));
  // J4. The editor preview is sealed (pointer-events-none) so internals aren't selectable.
  check("J4. editor CardsGrid preview wrapped pointer-events-none", /EditorCardsGridPreview[\s\S]{0,600}pointer-events-none/.test(sectionEditor));

  // J1/J2. Same component → identical source-resolution path in editor & public.
  const map: ReusableComponentMap = {
    "card-x": { id: "card-x", siteId: "s", name: "Card X", category: "card", layoutJson: [sectionWithButton()], status: "published", version: 1, isArchived: false, createdAt: "2026-01-01", updatedAt: "2026-01-01" },
  };
  const linkedProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "equal", cards: [{ id: "l1", title: "L", mode: "linkedCard", componentId: "card-x", sections: [] }] };
  const linkedHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: linkedProps, reusableComponents: map, depth: 0 }));
  check("J1/J2. linked Card renders through shared source path", linkedHtml.includes('href="https://ex.test/cta"') && linkedHtml.includes('data-widget="cardsGrid"'));

  // J5. CardsGridWidget exposes no selection/click handlers (internals sealed).
  check("J5. CardsGridWidget has no onSelect/onClick handlers", !/onSelect|onClick/.test(read("src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx")));

  // J8. New CardsGrid cards default to an unresolved linked (source-selection) slot.
  const added = addCardsGridCard(normalizeCardsGridProps({ cards: [{ id: "c1", title: "T", mode: "linkedCard", componentId: "card-x", sections: [] }] }));
  const newCard = added.cards[added.cards.length - 1];
  check("J8. addCardsGridCard creates an unresolved linked Card slot", newCard.mode === "linkedCard" && newCard.componentId === undefined && newCard.sections.length === 0);

  // 7. Existing local cards still normalize + render (backward compatible).
  const localKept = normalizeCardsGridProps({ cards: [{ id: "loc", title: "Old", mode: "local", sections: [sectionWithButton()] }] });
  check("J7. existing local card preserved through normalization", localKept.cards[0].mode === "local" && localKept.cards[0].sections.length === 1);
  const localHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: localKept, reusableComponents: {}, depth: 0 }));
  check("J7. existing local card still renders publicly", localHtml.includes('href="https://ex.test/cta"'));
}

// --- J. X7N-H — inline Card-source creation + legacy-local → source convert ---
{
  // Pure helper: linkCardsGridCardToSource works for both Part F (unresolved
  // linked slot gets its id) and Part G (local card becomes linked + sections
  // cleared); blank id is a no-op; only the target card changes.
  const props: CardsGridWidgetProps = {
    columns: 3, gap: "md", cardAspect: "auto",
    cards: [
      { id: "local-1", title: "Local", mode: "local", sections: [sectionWithButton()] },
      { id: "empty-1", title: "Empty", mode: "linkedCard", componentId: undefined, sections: [] },
    ],
  };
  const convertedLocal = linkCardsGridCardToSource(props, "local-1", "card-new");
  check("H1. local→source: card becomes linkedCard + componentId + cleared sections", convertedLocal.cards[0].mode === "linkedCard" && convertedLocal.cards[0].componentId === "card-new" && convertedLocal.cards[0].sections.length === 0);
  check("H1b. local→source leaves sibling slot untouched", convertedLocal.cards[1].mode === "linkedCard" && convertedLocal.cards[1].componentId === undefined);
  const filledEmpty = linkCardsGridCardToSource(props, "empty-1", "card-pick");
  check("H2. empty linked slot receives componentId", filledEmpty.cards[1].componentId === "card-pick" && filledEmpty.cards[1].mode === "linkedCard");
  const noop = linkCardsGridCardToSource(props, "local-1", "   ");
  check("H3. blank componentId is a no-op (local card unchanged)", noop.cards[0].mode === "local" && noop.cards[0].sections.length === 1);

  // Protected route forces category card, fixes site, fail-closed on disallowed
  // Card-source widgets, publishes, and never returns layout_json.
  const route = read("src/app/admin/components/create-card-source/route.ts");
  check("H4. create-card-source forces category card", route.includes('category: "card"'));
  check("H4b. create-card-source fixes site server-side", route.includes('SITE_SLUG = "local-site"') && !route.includes("searchParams.get(\"site"));
  check("H4c. create-card-source rejects disallowed Card-source widgets", route.includes("findDisallowedCardSourceEdges"));
  check("H4d. create-card-source publishes the new source", route.includes("publishReusableComponent"));
  check("H4e. create-card-source returns only safe metadata (no layout_json)", route.includes("componentId: created.component.id") && !route.includes("layout_json:"));
  check("H4f. create-card-source default layout is the Card default", route.includes("createDefaultCardSections"));

  // Inspector renders both create actions and threads onCreateSource.
  const content = read("src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx");
  check("H5. inspector renders create-new-source action (empty slot)", content.includes("linkedT.createSourceAction"));
  check("H5b. inspector renders create-from-local action", content.includes("linkedT.createFromLocalAction"));
  check("H5c. inspector calls linkCardsGridCardToSource after create", content.includes("linkCardsGridCardToSource"));
  check("H5d. inspector sends local sections for conversion", content.includes("layout: card.sections"));
  check("H5e. inspector does NOT clear local sections before source exists", content.includes("if (result.ok)"));

  // Threading: WidgetPropsEditor → inspector → editor shell.
  check("H6. WidgetPropsEditor passes onCreateSource", read("src/components/admin/pages/inspector/WidgetPropsEditor.tsx").includes("onCreateSource={onCreateCardSource}"));
  check("H6b. EditorRightInspector threads onCreateCardSource", read("src/components/admin/pages/visual-editor/shell/EditorRightInspector.tsx").includes("onCreateCardSource={onCreateCardSource}"));
  const shell = read("src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx");
  check("H6c. editor defines createCardSource → create-card-source route", shell.includes("/admin/components/create-card-source") && shell.includes("onCreateCardSource={createCardSource}"));
  check("H6d. createCardSource resolves new source into preview", shell.includes("resolveLinkedCardSource(result.componentId)"));

  // Containment unchanged: a Card source layout with cardsGrid is still flagged.
  const badLayout = [{ ...sectionWithButton(), widgets: [{ id: "cg", type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }];
  check("H7. Card-source-with-cardsGrid still flagged (route reuses this)", findDisallowedCardSourceEdges(badLayout).length > 0);

  // Converted slot renders through the shared public renderer once resolved.
  const map: ReusableComponentMap = {
    "card-new": { id: "card-new", siteId: "s", name: "New", category: "card", layoutJson: [sectionWithButton()], status: "published", version: 1, isArchived: false, createdAt: "x", updatedAt: "x" },
  };
  const convertedHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: convertedLocal, reusableComponents: map, depth: 0 }));
  check("H8. converted card renders linked source content", convertedHtml.includes('href="https://ex.test/cta"'));
}

if (failures > 0) {
  console.error(`\n${failures} cardsgrid-linked-card-polish assertion(s) failed.`);
  process.exit(1);
}
console.log("\ncardsgrid-linked-card-polish (X7N-F + X7N-Fix-2) assertions passed.");
