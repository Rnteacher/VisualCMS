/**
 * design-unit-editor-context — Phase X5.10
 *
 * Single source of truth for the *differences* between editing contexts in the
 * one unified visual editor. There is no separate "component editor" any more:
 * both pages and reusable components render the same shell
 * (`DesignUnitEditorShell` + `EditorTopBar` + `EditorLeftSidebar` +
 * `GridVisualEditor` + `EditorRightInspector` + `EditorSectionsDock`) driven by
 * `usePageEditorState`. The only things that vary by context are described here.
 *
 * Everything NOT in this contract (chrome, layout, selection, drag/drop, zoom,
 * breakpoints, dirty guard, save-status pattern) is identical across contexts.
 */

import type { GridPageLayout, WidgetType } from "@/lib/grid-cms/schema";
import type { GridDocument } from "@/lib/grid-cms/document-model";

export type DesignUnitEditorKind =
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card";

/**
 * Capability flags that decide which controls the ONE editor
 * (`DesignUnitVisualEditor`) renders for a given unit. This is how context
 * differences are expressed — never by forking the editor. A future unit type
 * (form, header, footer, template) is added by giving it a capabilities object,
 * not a new editor component.
 */
export type DesignUnitEditorCapabilities = {
  /** Show the publish button + run the publish flow (pages). */
  canPublish: boolean;
  /** Show the public preview link + template entry selector (pages). */
  canPreviewPublic: boolean;
  /** Show the page-settings gear + settings panel (pages). */
  canEditPageSettings: boolean;
  /** Allow inserting linked reusable components (drag tiles + drop). */
  canInsertLinkedComponents: boolean;
  /**
   * Restrict the widget palette to these types. Undefined = all registered
   * widgets. Existing widgets in a layout always render regardless of this.
   */
  allowedWidgetTypes?: WidgetType[];
};

/**
 * The context-specific behaviour fed into `usePageEditorState`. A `page` and a
 * `component` differ only in: where layout is saved, the body shape, whether a
 * publish endpoint exists, where "back" goes, and the initial selection.
 */
export type EditorUnitConfig = {
  kind: DesignUnitEditorKind;
  /** Internal href the back button navigates to (validated `/admin/...`). */
  backHref: string;
  /** POST target for a draft/layout save. */
  layoutSaveUrl: string;
  /**
   * Builds the JSON body for the layout save. Pages send `{ layout }` (which may
   * be a v1 layout or a v2 multi-canvas document — M1b); components send
   * `{ layout: sections }` (always single-canvas → a v1 layout).
   */
  buildLayoutBody: (layout: GridPageLayout | GridDocument) => unknown;
  /** Publish endpoint — pages only. Absent/null hides the publish button. */
  publishUrl?: string | null;
  /** Optional hook to read the save response JSON (e.g. component version bump). */
  onSaveSuccessJson?: (json: unknown) => void;
  /** Components select their first section on load so the inspector is populated. */
  initialSelectFirstSection?: boolean;
};
