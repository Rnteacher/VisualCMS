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
  AccordionWidgetProps,
  AlertWidgetProps,
  PricingWidgetProps,
  FormWidgetProps,
  ListingWidgetProps,
  ProgressWidgetProps,
  RatingWidgetProps,
  ImageCompareWidgetProps,
  FlipCardWidgetProps,
  AnchorMenuWidgetProps,
  BadgeWidgetProps,
  CarouselWidgetProps,
  FrameWidgetProps,
  ShapeWidgetProps,
  ChartWidgetProps,
  CountdownWidgetProps,
  ButtonWidgetProps,
  CardsGridWidgetProps,
  CardsWidgetProps,
  ComponentInstanceWidgetProps,
  CtaWidgetProps,
  DividerWidgetProps,
  DynamicFieldWidgetProps,
  EmbedWidgetProps,
  FaqWidgetProps,
  FeatureListWidgetProps,
  GalleryWidgetProps,
  GridSection,
  LogoStripWidgetProps,
  ListWidgetProps,
  MapWidgetProps,
  SocialLinksWidgetProps,
  StatsWidgetProps,
  TableWidgetProps,
  TestimonialWidgetProps,
  TimelineWidgetProps,
  HeadingWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  IconWidgetProps,
  NavWidgetProps,
  RichTextWidgetProps,
  TabsWidgetProps,
  TextWidgetProps,
  VideoWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { AccordionContentEditor } from "./widget-editors/AccordionContentEditor";
import { AnchorMenuContentEditor } from "./widget-editors/AnchorMenuContentEditor";
import { BadgeContentEditor } from "./widget-editors/BadgeContentEditor";
import { ShapeContentEditor } from "./widget-editors/ShapeContentEditor";
import { ChartContentEditor } from "./widget-editors/ChartContentEditor";
import { CountdownContentEditor } from "./widget-editors/CountdownContentEditor";
import { AlertContentEditor } from "./widget-editors/AlertContentEditor";
import { PricingContentEditor } from "./widget-editors/PricingContentEditor";
import { FormContentEditor } from "./widget-editors/FormContentEditor";
import { ListingContentEditor } from "./widget-editors/ListingContentEditor";
import { ProgressContentEditor } from "./widget-editors/ProgressContentEditor";
import { RatingContentEditor } from "./widget-editors/RatingContentEditor";
import { ImageCompareContentEditor } from "./widget-editors/ImageCompareContentEditor";
import { FlipCardContentEditor } from "./widget-editors/FlipCardContentEditor";
import { ButtonContentEditor } from "./widget-editors/ButtonContentEditor";
import { CardsContentEditor } from "./widget-editors/CardsContentEditor";
import { CardsGridContentEditor } from "./widget-editors/CardsGridContentEditor";
import { ComponentInstanceContentEditor } from "./widget-editors/ComponentInstanceContentEditor";
import { CtaContentEditor } from "./widget-editors/CtaContentEditor";
import { DividerContentEditor } from "./widget-editors/DividerContentEditor";
import { DynamicFieldContentEditor } from "./widget-editors/DynamicFieldContentEditor";
import { EmbedContentEditor } from "./widget-editors/EmbedContentEditor";
import { GalleryContentEditor } from "./widget-editors/GalleryContentEditor";
import { SocialLinksContentEditor } from "./widget-editors/SocialLinksContentEditor";
import { StatsContentEditor } from "./widget-editors/StatsContentEditor";
import { LogoStripContentEditor } from "./widget-editors/LogoStripContentEditor";
import { ListContentEditor } from "./widget-editors/ListContentEditor";
import { TestimonialContentEditor } from "./widget-editors/TestimonialContentEditor";
import { FeatureListContentEditor } from "./widget-editors/FeatureListContentEditor";
import { FaqContentEditor } from "./widget-editors/FaqContentEditor";
import { TimelineContentEditor } from "./widget-editors/TimelineContentEditor";
import { MapContentEditor } from "./widget-editors/MapContentEditor";
import { TableContentEditor } from "./widget-editors/TableContentEditor";
import { HeadingContentEditor } from "./widget-editors/HeadingContentEditor";
import { HeroContentEditor } from "./widget-editors/HeroContentEditor";
import { IconContentEditor } from "./widget-editors/IconContentEditor";
import { ImageContentEditor } from "./widget-editors/ImageContentEditor";
import { NavContentEditor } from "./widget-editors/NavContentEditor";
import { RichTextContentEditor } from "./widget-editors/RichTextContentEditor";
import { SpacerContentEditor } from "./widget-editors/SpacerContentEditor";
import { TabsContentEditor } from "./widget-editors/TabsContentEditor";
import { CarouselContentEditor } from "./widget-editors/CarouselContentEditor";
import { FrameContentEditor } from "./widget-editors/FrameContentEditor";
import { TextContentEditor } from "./widget-editors/TextContentEditor";
import { VideoContentEditor } from "./widget-editors/VideoContentEditor";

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
  /** Enters the focused nested-panel editor for a container widget (X7L-B). */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
  /** Live-resolves a picked CardsGrid linked Card source into preview (X7N-F). */
  onResolveLinkedCardSource?: (componentId: string) => void;
  /** Creates/converts a Card source for a CardsGrid slot, returns its id (X7N-H). */
  onCreateCardSource?: (input?: {
    layout?: GridSection[];
    name?: string;
  }) => Promise<{ ok: true; componentId: string } | { ok: false }>;
};

export function WidgetPropsEditor({
  widget,
  onChange,
  pageId,
  pageSlug,
  activeEntryContext,
  reusableComponents,
  onEnterNestedPanelEdit,
  onResolveLinkedCardSource,
  onCreateCardSource,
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
    case "video":
      return (
        <VideoContentEditor
          props={widget.props as VideoWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "embed":
      return (
        <EmbedContentEditor
          props={widget.props as EmbedWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "gallery":
      return (
        <GalleryContentEditor
          props={widget.props as GalleryWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "socialLinks":
      return (
        <SocialLinksContentEditor
          props={widget.props as SocialLinksWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "stats":
      return (
        <StatsContentEditor
          props={widget.props as StatsWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "logoStrip":
      return (
        <LogoStripContentEditor
          props={widget.props as LogoStripWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "testimonial":
      return (
        <TestimonialContentEditor
          props={widget.props as TestimonialWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "featureList":
      return (
        <FeatureListContentEditor
          props={widget.props as FeatureListWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "faq":
      return (
        <FaqContentEditor
          props={widget.props as FaqWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "timeline":
      return (
        <TimelineContentEditor
          props={widget.props as TimelineWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "map":
      return (
        <MapContentEditor
          props={widget.props as MapWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "table":
      return (
        <TableContentEditor
          props={widget.props as TableWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "list":
      return (
        <ListContentEditor
          props={widget.props as ListWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "anchorMenu":
      return (
        <AnchorMenuContentEditor
          props={widget.props as AnchorMenuWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "badge":
      return (
        <BadgeContentEditor
          props={widget.props as BadgeWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "shape":
      return (
        <ShapeContentEditor
          props={widget.props as ShapeWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "chart":
      return (
        <ChartContentEditor
          props={widget.props as ChartWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "countdown":
      return (
        <CountdownContentEditor
          props={widget.props as CountdownWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "alert":
      return (
        <AlertContentEditor
          props={widget.props as AlertWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "pricing":
      return (
        <PricingContentEditor
          props={widget.props as PricingWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "form":
      return (
        <FormContentEditor
          props={widget.props as FormWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "listing":
      return (
        <ListingContentEditor
          props={widget.props as ListingWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "progress":
      return (
        <ProgressContentEditor
          props={widget.props as ProgressWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "rating":
      return (
        <RatingContentEditor
          props={widget.props as RatingWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "imageCompare":
      return (
        <ImageCompareContentEditor
          props={widget.props as ImageCompareWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "flipCard":
      return (
        <FlipCardContentEditor
          props={widget.props as FlipCardWidgetProps}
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
    case "divider":
      return (
        <DividerContentEditor
          props={widget.props as DividerWidgetProps}
          onChange={(next) => onChange(next)}
        />
      );
    case "spacer":
      // X7K-Fix: Spacer has no inspector props — height is controlled by
      // resizing the widget frame in the editor (grid rowSpan).
      return <SpacerContentEditor />;
    case "tabs":
      return (
        <TabsContentEditor
          props={widget.props as TabsWidgetProps}
          onChange={(next) => onChange(next)}
          widgetId={widget.id}
          onEnterNestedPanelEdit={onEnterNestedPanelEdit}
        />
      );
    case "accordion":
      return (
        <AccordionContentEditor
          props={widget.props as AccordionWidgetProps}
          onChange={(next) => onChange(next)}
          widgetId={widget.id}
          onEnterNestedPanelEdit={onEnterNestedPanelEdit}
        />
      );
    case "carousel":
      return (
        <CarouselContentEditor
          props={widget.props as CarouselWidgetProps}
          onChange={(next) => onChange(next)}
          widgetId={widget.id}
          onEnterNestedPanelEdit={onEnterNestedPanelEdit}
        />
      );
    case "frame":
      return (
        <FrameContentEditor
          props={widget.props as FrameWidgetProps}
          onChange={(next) => onChange(next)}
          widgetId={widget.id}
          onEnterNestedPanelEdit={onEnterNestedPanelEdit}
        />
      );
    case "icon":
      return (
        <IconContentEditor
          props={widget.props as IconWidgetProps}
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
    case "cardsGrid":
      return (
        <CardsGridContentEditor
          props={widget.props as CardsGridWidgetProps}
          onChange={(next) => onChange(next)}
          widgetId={widget.id}
          onEnterNestedPanelEdit={onEnterNestedPanelEdit}
          reusableComponents={reusableComponents}
          onResolveSource={onResolveLinkedCardSource}
          onCreateSource={onCreateCardSource}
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
