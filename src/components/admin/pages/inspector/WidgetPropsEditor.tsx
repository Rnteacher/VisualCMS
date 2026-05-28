"use client";

import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import type {
  CtaWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { CtaContentEditor } from "./widget-editors/CtaContentEditor";
import { HeroContentEditor } from "./widget-editors/HeroContentEditor";
import { ImageContentEditor } from "./widget-editors/ImageContentEditor";
import { RichTextContentEditor } from "./widget-editors/RichTextContentEditor";
import { InspectorTabs } from "./InspectorTabs";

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
};

export function WidgetPropsEditor({ widget, onChange, pageId, pageSlug }: Props) {
  // Resolve the widget-specific content editor for the active widget type.
  // This is passed as the children of InspectorTabs (Content tab).
  const contentEditor = (() => {
    switch (widget.type) {
      case "hero":
        return (
          <HeroContentEditor
            props={widget.props as HeroWidgetProps}
            onChange={(next) => onChange(next)}
            pageId={pageId}
            widgetId={widget.id}
            pageSlug={pageSlug}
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
      default:
        return null;
    }
  })();

  return <InspectorTabs>{contentEditor}</InspectorTabs>;
}
