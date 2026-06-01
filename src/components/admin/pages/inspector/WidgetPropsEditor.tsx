"use client";

/**
 * WidgetPropsEditor
 *
 * Dispatches to the widget-specific content editor for the active widget.
 * Returns the content editor directly — tab chrome is handled by the outer
 * EditorRightInspector, which already owns content/design/advanced tabs.
 *
 * (InspectorTabs was removed in Phase 7C to eliminate the duplicate tab bars
 * that appeared in the full-screen editor shell.)
 */

import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import type { ActiveEntryContext } from "./bindings/WidgetPropBindingPanel";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type {
  ButtonWidgetProps,
  CardsWidgetProps,
  ComponentInstanceWidgetProps,
  CtaWidgetProps,
  DynamicFieldWidgetProps,
  HeadingWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  NavWidgetProps,
  RichTextWidgetProps,
  TextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { ButtonContentEditor } from "./widget-editors/ButtonContentEditor";
import { CardsContentEditor } from "./widget-editors/CardsContentEditor";
import { ComponentInstanceContentEditor } from "./widget-editors/ComponentInstanceContentEditor";
import { CtaContentEditor } from "./widget-editors/CtaContentEditor";
import { DynamicFieldContentEditor } from "./widget-editors/DynamicFieldContentEditor";
import { HeadingContentEditor } from "./widget-editors/HeadingContentEditor";
import { HeroContentEditor } from "./widget-editors/HeroContentEditor";
import { ImageContentEditor } from "./widget-editors/ImageContentEditor";
import { NavContentEditor } from "./widget-editors/NavContentEditor";
import { RichTextContentEditor } from "./widget-editors/RichTextContentEditor";
import { TextContentEditor } from "./widget-editors/TextContentEditor";

type Props = {
  widget: WidgetInstance;
  onChange: (nextProps: WidgetPartialProps) => void;
  /**
   * The page ID from the full-screen editor route.  When present, the
   * `HeroContentEditor` will render the heading binding panel.  Optional so
   * the component remains usable in contexts that do not have a pageId
   * available.
   */
  pageId?: string;
  /**
   * The page slug — threaded down to HeadingBindingPanel to build the preview
   * URL (/preview/[slug]?entryId=...). Optional for the same reason as pageId.
   */
  pageSlug?: string;
  /** Optional page-level active entry context. See WidgetPropBindingPanel. */
  activeEntryContext?: ActiveEntryContext;
  /** Resolved reusable components, when available in the current editor. */
  reusableComponents?: ReusableComponentMap;
};

export function WidgetPropsEditor({
  widget,
  onChange,
  pageId,
  pageSlug,
  activeEntryContext,
  reusableComponents,
}: Props) {
  switch (widget.type) {
    case "hero":
      return (
        <HeroContentEditor
          props={widget.props as HeroWidgetProps}
          onChange={(next) => onChange(next)}
          pageId={pageId}
          widgetId={widget.id}
          pageSlug={pageSlug}
          activeEntryContext={activeEntryContext}
        />
      );
    case "richText":
      return (
        <RichTextContentEditor
          props={widget.props as RichTextWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "image":
      return (
        <ImageContentEditor
          props={widget.props as ImageWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "cta":
      return (
        <CtaContentEditor
          props={widget.props as CtaWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "heading":
      return (
        <HeadingContentEditor
          props={widget.props as HeadingWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "text":
      return (
        <TextContentEditor
          props={widget.props as TextWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "button":
      return (
        <ButtonContentEditor
          props={widget.props as ButtonWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "dynamicField":
      return (
        <DynamicFieldContentEditor
          props={widget.props as DynamicFieldWidgetProps}
          onChange={(next) => onChange(next)}
          pageId={pageId}
          widgetId={widget.id}
          pageSlug={pageSlug}
          activeEntryContext={activeEntryContext}
        />
      );
    case "nav":
      return (
        <NavContentEditor
          props={widget.props as NavWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "cards":
      return (
        <CardsContentEditor
          props={widget.props as CardsWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "componentInstance": {
      const componentProps = widget.props as ComponentInstanceWidgetProps;
      const componentId = componentProps.componentId?.trim();
      return (
        <ComponentInstanceContentEditor
          props={componentProps}
          onChange={(next) => onChange(next)}
          resolvedComponentName={
            componentId
              ? reusableComponents?.[componentId]?.name
              : undefined
          }
        />
      );
    }
    default:
      return null;
  }
}
