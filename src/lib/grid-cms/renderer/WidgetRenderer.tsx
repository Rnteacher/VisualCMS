import type {
  AccordionWidgetProps,
  AnchorMenuWidgetProps,
  BadgeWidgetProps,
  ButtonWidgetProps,
  CardsGridWidgetProps,
  CardsWidgetProps,
  AlertWidgetProps,
  PricingWidgetProps,
  FormWidgetProps,
  ListingWidgetProps,
  ProgressWidgetProps,
  RatingWidgetProps,
  ImageCompareWidgetProps,
  FlipCardWidgetProps,
  CarouselWidgetProps,
  ChartWidgetProps,
  ComponentInstanceWidgetProps,
  CountdownWidgetProps,
  CtaWidgetProps,
  DividerWidgetProps,
  DynamicFieldWidgetProps,
  EmbedWidgetProps,
  FrameWidgetProps,
  GalleryWidgetProps,
  HeadingWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  IconWidgetProps,
  NavWidgetProps,
  FaqWidgetProps,
  FeatureListWidgetProps,
  LogoStripWidgetProps,
  MapWidgetProps,
  RichTextWidgetProps,
  ShapeWidgetProps,
  SocialLinksWidgetProps,
  StatsWidgetProps,
  TabsWidgetProps,
  TableWidgetProps,
  ListWidgetProps,
  TestimonialWidgetProps,
  TextWidgetProps,
  TimelineWidgetProps,
  VideoWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { AccordionWidget } from "./widgets/AccordionWidget";
import { AnchorMenuWidget } from "./widgets/AnchorMenuWidget";
import { BadgeWidget } from "./widgets/BadgeWidget";
import { ButtonWidget } from "./widgets/ButtonWidget";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import { CardsWidget } from "./widgets/CardsWidget";
import { CardsGridWidget } from "./widgets/CardsGridWidget";
import { CarouselWidget } from "./widgets/CarouselWidget";
import { ChartWidget } from "./widgets/ChartWidget";
import { FrameWidget } from "./widgets/FrameWidget";
import { CountdownWidget } from "./widgets/CountdownWidget";
import { AlertWidget } from "./widgets/AlertWidget";
import { PricingWidget } from "./widgets/PricingWidget";
import { FormWidget } from "./widgets/FormWidget";
import { ListingWidget } from "./widgets/ListingWidget";
import { ProgressWidget } from "./widgets/ProgressWidget";
import { RatingWidget } from "./widgets/RatingWidget";
import { ImageCompareWidget } from "./widgets/ImageCompareWidget";
import { FlipCardWidget } from "./widgets/FlipCardWidget";
import { ComponentInstanceWidget } from "./widgets/ComponentInstanceWidget";
import { CtaWidget } from "./widgets/CtaWidget";
import { DividerWidget } from "./widgets/DividerWidget";
import { DynamicFieldWidget } from "./widgets/DynamicFieldWidget";
import { EmbedWidget } from "./widgets/EmbedWidget";
import { GalleryWidget } from "./widgets/GalleryWidget";
import type { ResolvedGalleryItem } from "./widgets/GalleryWidget";
import { normalizeGalleryProps } from "../gallery-utils";
import { HeadingWidget } from "./widgets/HeadingWidget";
import { HeroWidget } from "./widgets/HeroWidget";
import { IconWidget } from "./widgets/IconWidget";
import { ImageWidget } from "./widgets/ImageWidget";
import { NavWidget } from "./widgets/NavWidget";
import { RichTextWidget } from "./widgets/RichTextWidget";
import { FaqWidget } from "./widgets/FaqWidget";
import { FeatureListWidget } from "./widgets/FeatureListWidget";
import { LogoStripWidget } from "./widgets/LogoStripWidget";
import type { ResolvedLogoItem } from "./widgets/LogoStripWidget";
import { MapWidget } from "./widgets/MapWidget";
import { TimelineWidget } from "./widgets/TimelineWidget";
import { normalizeFeatureListProps } from "../feature-list-utils";
import { normalizeTimelineProps } from "../timeline-utils";
import { ShapeWidget } from "./widgets/ShapeWidget";
import { SocialLinksWidget } from "./widgets/SocialLinksWidget";
import { SpacerWidget } from "./widgets/SpacerWidget";
import { StatsWidget } from "./widgets/StatsWidget";
import { TabsWidget } from "./widgets/TabsWidget";
import { TableWidget } from "./widgets/TableWidget";
import { ListWidget } from "./widgets/ListWidget";
import { TestimonialWidget } from "./widgets/TestimonialWidget";
import { normalizeLogoStripProps } from "../logo-strip-utils";
import { normalizeTestimonialProps } from "../testimonial-utils";
import { TextWidget } from "./widgets/TextWidget";
import { VideoWidget } from "./widgets/VideoWidget";
import {
  getWidgetStyleClassName,
  getWidgetInlineStyle,
  getWidgetSpacingStyle,
} from "../widget-style";
import {
  getEntranceAnimationClassName,
  getEntranceAnimationDataAttributes,
  getExitAnimationDataAttributes,
  getEntranceAnimationStyle,
  getHoverEffectClassName,
  getMouseParallaxClassName,
  getMouseParallaxDataAttributes,
} from "../animation";
import type { WidgetAnimation, WidgetEntranceAnimation } from "../animation";
import {
  getPresetSkinClass,
  mergePresetStyle,
  resolveWidgetPreset,
} from "../widget-presets";
import {
  getWrapperLinkAttributes,
  isWrapperLinkEligible,
} from "../wrapper-link";

// ---------------------------------------------------------------------------
// Media asset URL resolution helpers
// ---------------------------------------------------------------------------

function buildPublicMediaUrl(assetId: string) {
  return `/media/${encodeURIComponent(assetId)}`;
}

/**
 * Real DB-backed image assets resolve to the same-origin public media route
 * instead of direct Drive URLs. Editor-only fake assets have no drive_file_id,
 * so they keep using their supplied thumbnail_url/admin proxy value.
 *
 * Returns the best usable URL from a resolved media asset for use as an
 * image source (`<img src>` or CSS `background-image`).
 *
 * Priority order: thumbnail_url → download_url → preview_url.
 *
 * Rationale:
 *   - `thumbnail_url` is a stable Drive thumbnail URL
 *     (`https://drive.google.com/thumbnail?id=…`) — suitable as `<img src>`.
 *   - `download_url` (`webContentLink`) is the direct binary download URL —
 *     also usable as `<img src>` for non-native Drive files.
 *   - `preview_url` (`webViewLink`) is the Drive web *viewer* page URL
 *     (e.g. `https://drive.google.com/file/d/…/view`).  It returns HTML, not
 *     image bytes, so it is NOT suitable as `<img src>`.  It is used only as
 *     a final fallback (e.g. for document kinds that have no thumbnail).
 *
 * Returns `null` when no URL is stored on the asset (all three are null).
 */
function pickAssetUrl(asset: MediaAsset): string | null {
  if (asset.drive_file_id && asset.mime_type.startsWith("image/")) {
    return buildPublicMediaUrl(asset.id);
  }

  return asset.thumbnail_url ?? asset.download_url ?? asset.preview_url;
}

/**
 * Resolves the effective `src` for an Image widget.
 *
 * Resolution order:
 *   1. If `props.mediaAssetId` is set and the asset exists in the map,
 *      use the asset's best URL, falling back to `props.src`.
 *   2. Otherwise use `props.src` as-is.
 */
function resolveImageSrc(
  props: ImageWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): string {
  if (props.mediaAssetId) {
    const asset = mediaAssets?.[props.mediaAssetId];
    if (asset) {
      return pickAssetUrl(asset) ?? props.src;
    }
  }
  return props.src;
}

function pickVideoAssetUrl(asset: MediaAsset): string | null {
  if (asset.kind !== "video" && !asset.mime_type.startsWith("video/")) {
    return null;
  }
  return asset.download_url;
}

function resolveVideoProps(
  props: VideoWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): VideoWidgetProps {
  let src = props.src;
  let posterUrl = props.posterUrl;

  if (props.mediaAssetId) {
    const asset = mediaAssets?.[props.mediaAssetId];
    if (asset) {
      src = pickVideoAssetUrl(asset) ?? src;
    }
  }

  if (props.posterMediaAssetId) {
    const posterAsset = mediaAssets?.[props.posterMediaAssetId];
    if (posterAsset) {
      posterUrl = pickAssetUrl(posterAsset) ?? posterUrl;
    }
  }

  return { ...props, src, posterUrl };
}

/**
 * Resolves the effective `backgroundImageUrl` for a Hero widget.
 *
 * Resolution order:
 *   1. If `props.backgroundMediaAssetId` is set and the asset exists in the
 *      map, use the asset's best URL, falling back to `props.backgroundImageUrl`.
 *   2. Otherwise use `props.backgroundImageUrl` as-is.
 */
function resolveHeroBackground(
  props: HeroWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): string | null {
  if (props.backgroundMediaAssetId) {
    const asset = mediaAssets?.[props.backgroundMediaAssetId];
    if (asset) {
      return pickAssetUrl(asset) ?? props.backgroundImageUrl;
    }
  }
  return props.backgroundImageUrl;
}

/**
 * Resolves card item images from media assets while preserving raw image URL
 * fallback. CardsWidget remains unaware of MediaAssetMap and receives regular
 * imageUrl values.
 */
function resolveCardsProps(
  props: CardsWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): CardsWidgetProps {
  if (!props.items?.length) return props;

  return {
    ...props,
    items: props.items.map((item) => {
      if (!item.mediaAssetId) return item;
      const asset = mediaAssets?.[item.mediaAssetId];
      if (!asset) return item;
      return {
        ...item,
        imageUrl: pickAssetUrl(asset) ?? item.imageUrl,
      };
    }),
  };
}

/**
 * Resolves Gallery item image URLs from the media map (same-origin /media/<id>
 * for real Drive image assets, or the supplied thumbnail for editor-only fake
 * assets). GalleryWidget stays media-unaware and receives resolved URLs only.
 * Invalid/unresolved items keep a null URL so the renderer shows a placeholder.
 */
function resolveGalleryItems(
  props: GalleryWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): ResolvedGalleryItem[] {
  const normalized = normalizeGalleryProps(props);
  return normalized.items.map((item) => {
    let url: string | null = null;
    if (item.mediaAssetId) {
      const asset = mediaAssets?.[item.mediaAssetId];
      if (asset) url = pickAssetUrl(asset);
    }
    return {
      id: item.id,
      url,
      alt: item.alt ?? "",
      caption: item.caption ?? "",
    };
  });
}

/**
 * Resolves Logo Strip item image URLs from the media map (preferring a resolved
 * media asset, then a safe raw imageUrl). LogoStripWidget stays media-unaware and
 * receives resolved URLs only; unresolved logos keep a null URL → placeholder.
 */
function resolveLogoStripItems(
  props: LogoStripWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): ResolvedLogoItem[] {
  const normalized = normalizeLogoStripProps(props);
  return normalized.items.map((item) => {
    let url: string | null = null;
    if (item.mediaAssetId) {
      const asset = mediaAssets?.[item.mediaAssetId];
      if (asset) url = pickAssetUrl(asset);
    }
    if (!url && item.imageUrl) url = item.imageUrl;
    return {
      id: item.id,
      name: item.name,
      url,
      ...(item.href ? { href: item.href } : {}),
    };
  });
}

/**
 * Resolves the Testimonial avatar URL from the media map (preferring a resolved
 * media asset, then a safe raw imageUrl). Returns null when unresolved.
 */
function resolveTestimonialAvatar(
  props: TestimonialWidgetProps,
  mediaAssets: MediaAssetMap | undefined,
): string | null {
  const normalized = normalizeTestimonialProps(props);
  if (normalized.mediaAssetId) {
    const asset = mediaAssets?.[normalized.mediaAssetId];
    if (asset) {
      const url = pickAssetUrl(asset);
      if (url) return url;
    }
  }
  return normalized.imageUrl ?? null;
}

// ---------------------------------------------------------------------------
// WidgetRenderer
// ---------------------------------------------------------------------------

/**
 * Renders a single widget instance.
 *
 * When `mediaAssets` is provided, Image and Hero widgets resolve their
 * effective URLs from the map before rendering. Widget components
 * (ImageWidget, HeroWidget) remain unaware of media assets and always
 * receive fully-resolved URL strings.
 *
 * When `reusableComponents` is provided, `componentInstance` widgets
 * resolve and render the referenced component layout read-only. Components
 * not present in the map (missing, unpublished, or failed validation) render
 * nothing (safe public placeholder).
 *
 * `depth` is the recursion guard for nested component instances. It is 0 at
 * the host-page level and incremented to 1 inside a component's inner layout.
 * Any `componentInstance` widget encountered at depth >= 1 is a no-op
 * (renders nothing) to prevent infinite recursion.
 */
export function WidgetRenderer({
  widget,
  mediaAssets,
  reusableComponents,
  depth = 0,
  pageId,
  entranceOverride,
}: {
  widget: WidgetInstance;
  mediaAssets?: MediaAssetMap;
  /** Map of resolved reusable components (keyed by component ID). */
  reusableComponents?: ReusableComponentMap;
  /**
   * Recursion depth for componentInstance rendering.
   * - 0 = host page level (resolve and render the component).
   * - >= 1 = inside a component's inner layout (render nothing/placeholder).
   */
  depth?: number;
  /**
   * F4: id of the page this tree renders inside, threaded from the public page
   * so a first-party `form` widget can stamp its (page_id, widget_id) for the
   * submit endpoint. Absent in editor/preview ⇒ the form keeps its own action.
   */
  pageId?: string;
  /**
   * M3: a section "scene" entrance for this widget (staggered). Applied ONLY when
   * the widget has no entrance animation of its own — never overrides it.
   */
  entranceOverride?: WidgetEntranceAnimation;
}) {
  let element: React.ReactNode = null;

  switch (widget.type) {
    case "hero": {
      const props = widget.props as HeroWidgetProps;
      const resolvedBackground = resolveHeroBackground(props, mediaAssets);
      element = (
        <HeroWidget
          props={{ ...props, backgroundImageUrl: resolvedBackground }}
        />
      );
      break;
    }
    case "richText":
      element = <RichTextWidget props={widget.props as RichTextWidgetProps} />;
      break;
    case "image": {
      const props = widget.props as ImageWidgetProps;
      const resolvedSrc = resolveImageSrc(props, mediaAssets);
      element = <ImageWidget props={{ ...props, src: resolvedSrc }} />;
      break;
    }
    case "video": {
      const props = widget.props as VideoWidgetProps;
      element = <VideoWidget props={resolveVideoProps(props, mediaAssets)} />;
      break;
    }
    case "embed":
      element = <EmbedWidget props={widget.props as EmbedWidgetProps} />;
      break;
    case "gallery": {
      const props = widget.props as GalleryWidgetProps;
      const normalized = normalizeGalleryProps(props);
      element = (
        <GalleryWidget
          items={resolveGalleryItems(props, mediaAssets)}
          layout={normalized.layout}
          columns={normalized.columns}
          gap={normalized.gap}
          aspectRatio={normalized.aspectRatio}
          showCaptions={normalized.showCaptions}
        />
      );
      break;
    }
    case "cta":
      element = <CtaWidget props={widget.props as CtaWidgetProps} />;
      break;
    case "heading":
      element = <HeadingWidget props={widget.props as HeadingWidgetProps} />;
      break;
    case "text":
      element = <TextWidget props={widget.props as TextWidgetProps} />;
      break;
    case "button":
      element = <ButtonWidget props={widget.props as ButtonWidgetProps} />;
      break;
    case "divider":
      element = <DividerWidget props={widget.props as DividerWidgetProps} />;
      break;
    case "spacer":
      // X7K-Fix: Spacer is frame-size-driven. Its height comes from the grid
      // cell (placement rowSpan) applied in SectionRenderer, not from props.
      element = <SpacerWidget />;
      break;
    case "icon":
      element = <IconWidget props={widget.props as IconWidgetProps} />;
      break;
    case "dynamicField":
      element = (
        <DynamicFieldWidget props={widget.props as DynamicFieldWidgetProps} />
      );
      break;
    case "nav":
      element = <NavWidget props={widget.props as NavWidgetProps} />;
      break;
    case "socialLinks":
      element = (
        <SocialLinksWidget props={widget.props as SocialLinksWidgetProps} />
      );
      break;
    case "stats":
      element = <StatsWidget props={widget.props as StatsWidgetProps} />;
      break;
    case "logoStrip": {
      const props = widget.props as LogoStripWidgetProps;
      const normalized = normalizeLogoStripProps(props);
      element = (
        <LogoStripWidget
          items={resolveLogoStripItems(props, mediaAssets)}
          layout={normalized.layout}
          columns={normalized.columns}
          logoSize={normalized.logoSize}
          grayscale={normalized.grayscale}
          showNames={normalized.showNames}
          align={normalized.align}
        />
      );
      break;
    }
    case "testimonial": {
      const props = widget.props as TestimonialWidgetProps;
      const normalized = normalizeTestimonialProps(props);
      element = (
        <TestimonialWidget
          quote={normalized.quote}
          authorName={normalized.authorName}
          authorRole={normalized.authorRole}
          avatarUrl={resolveTestimonialAvatar(props, mediaAssets)}
          variant={normalized.variant}
          align={normalized.align}
          showQuoteMark={normalized.showQuoteMark}
        />
      );
      break;
    }
    case "featureList":
      element = (
        <FeatureListWidget
          props={normalizeFeatureListProps(widget.props as FeatureListWidgetProps)}
        />
      );
      break;
    case "faq":
      element = <FaqWidget props={widget.props as FaqWidgetProps} />;
      break;
    case "timeline":
      element = (
        <TimelineWidget props={normalizeTimelineProps(widget.props as TimelineWidgetProps)} />
      );
      break;
    case "map":
      element = <MapWidget props={widget.props as MapWidgetProps} />;
      break;
    case "table":
      element = <TableWidget props={widget.props as TableWidgetProps} />;
      break;
    case "list":
      element = <ListWidget props={widget.props as ListWidgetProps} />;
      break;
    case "anchorMenu":
      element = <AnchorMenuWidget props={widget.props as AnchorMenuWidgetProps} />;
      break;
    case "badge":
      element = <BadgeWidget props={widget.props as BadgeWidgetProps} />;
      break;
    case "shape":
      element = <ShapeWidget props={widget.props as ShapeWidgetProps} />;
      break;
    case "chart":
      element = <ChartWidget props={widget.props as ChartWidgetProps} />;
      break;
    case "countdown":
      element = <CountdownWidget props={widget.props as CountdownWidgetProps} />;
      break;
    case "alert":
      element = <AlertWidget props={widget.props as AlertWidgetProps} />;
      break;
    case "pricing":
      element = <PricingWidget props={widget.props as PricingWidgetProps} />;
      break;
    case "form":
      element = (
        <FormWidget
          props={widget.props as FormWidgetProps}
          pageId={pageId}
          widgetId={widget.id}
        />
      );
      break;
    case "listing":
      element = <ListingWidget props={widget.props as ListingWidgetProps} />;
      break;
    case "progress":
      element = <ProgressWidget props={widget.props as ProgressWidgetProps} />;
      break;
    case "rating":
      element = <RatingWidget props={widget.props as RatingWidgetProps} />;
      break;
    case "imageCompare":
      element = <ImageCompareWidget props={widget.props as ImageCompareWidgetProps} />;
      break;
    case "flipCard":
      element = <FlipCardWidget props={widget.props as FlipCardWidgetProps} />;
      break;
    case "cards": {
      const props = widget.props as CardsWidgetProps;
      element = <CardsWidget props={resolveCardsProps(props, mediaAssets)} />;
      break;
    }
    case "cardsGrid": {
      // Container Widget - nested card sections render via SectionRenderer.
      // depth>=1 means this grid was smuggled into another nested container;
      // normalization should already drop it, but fail closed defensively.
      if (depth >= 1) {
        element = null;
        break;
      }
      element = (
        <CardsGridWidget
          props={widget.props as CardsGridWidgetProps}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          depth={depth}
        />
      );
      break;
    }
    case "tabs": {
      // Container Widget — nested panels render via SectionRenderer (RGL-free).
      // depth>=1 means this tabs is (defensively) nested; normalization already
      // strips nested tabs, but guard anyway so the public renderer can never
      // recurse into a container inside a container.
      if (depth >= 1) {
        element = null;
        break;
      }
      element = (
        <TabsWidget
          props={widget.props as TabsWidgetProps}
          mediaAssets={mediaAssets}
        />
      );
      break;
    }
    case "accordion": {
      // Container Widget — nested panels render via SectionRenderer (RGL-free).
      // Same depth guard as tabs: a container can never render inside a
      // container (normalization also strips nested containers defensively).
      if (depth >= 1) {
        element = null;
        break;
      }
      element = (
        <AccordionWidget
          props={widget.props as AccordionWidgetProps}
          mediaAssets={mediaAssets}
        />
      );
      break;
    }
    case "carousel": {
      // Container Widget — slides render via SectionRenderer (RGL-free), enhanced
      // by the vanilla runtime/carousel.js. Same depth guard as tabs/accordion.
      if (depth >= 1) {
        element = null;
        break;
      }
      element = (
        <CarouselWidget
          props={widget.props as CarouselWidgetProps}
          mediaAssets={mediaAssets}
        />
      );
      break;
    }
    case "frame": {
      // Container Widget — single skinned panel renders via SectionRenderer
      // (RGL-free, zero JS). Same depth guard as the other containers.
      if (depth >= 1) {
        element = null;
        break;
      }
      element = (
        <FrameWidget
          props={widget.props as FrameWidgetProps}
          mediaAssets={mediaAssets}
        />
      );
      break;
    }
    case "componentInstance": {
      const props = widget.props as ComponentInstanceWidgetProps;
      element = (
        <ComponentInstanceWidget
          componentId={props.componentId}
          label={props.label}
          reusableComponents={reusableComponents ?? {}}
          mediaAssets={mediaAssets}
          depth={depth}
        />
      );
      break;
    }
    default:
      element = null;
      break;
  }

  if (!element) return null;

  // W3: a visual preset overlays its token style UNDER the widget's own style
  // (user style wins) and appends a curated skin class. Renders through the same
  // sanitized pipeline as hand-set styles — no arbitrary CSS.
  const preset = resolveWidgetPreset(widget.type, widget.presetId);
  const effectiveStyle = mergePresetStyle(preset?.style, widget.style);
  const presetSkinClass = getPresetSkinClass(widget.type, widget.presetId);
  const styleClass = getWidgetStyleClassName(effectiveStyle);
  const colorInline = getWidgetInlineStyle(effectiveStyle);
  const spacingInline = getWidgetSpacingStyle(effectiveStyle);
  // B2a: load-triggered CSS entrance animation. Pure CSS — the resting state is
  // the natural one, so content stays visible with JS off or reduced-motion.
  // M3: a section scene supplies a staggered entrance ONLY when the widget has
  // none of its own (an explicit per-widget animation always wins).
  const effectiveAnimation: WidgetAnimation | undefined = widget.animation?.entrance
    ? widget.animation
    : entranceOverride
      ? { ...widget.animation, entrance: entranceOverride }
      : widget.animation;
  const animClass = getEntranceAnimationClassName(effectiveAnimation);
  const animStyle = getEntranceAnimationStyle(effectiveAnimation);
  // B2b/B2c: a viewport/click/time entrance emits a data attribute (no keyframe
  // class) so it renders visible at rest; runtime/animations.js plays it on the
  // matching event.
  // B2: an exit animation emits data-anim-exit; the runtime plays it (the
  // keyframe in reverse) on viewport-leave and clears it on re-entry.
  // M3: mouse-parallax — data-mousefx carries the bounded max travel; the runtime
  // drives --mfx-x/--mfx-y, consumed by the vc-mousefx class's CSS `translate`.
  const animData = {
    ...getEntranceAnimationDataAttributes(effectiveAnimation),
    ...getExitAnimationDataAttributes(effectiveAnimation),
    ...getMouseParallaxDataAttributes(effectiveAnimation),
  };
  const hasAnimData = Object.keys(animData).length > 0;
  // B2c: pure-CSS hover effect class (no JS, no keyframes).
  const hoverClass = getHoverEffectClassName(effectiveAnimation);
  const parallaxClass = getMouseParallaxClassName(effectiveAnimation);
  const inlineStyle =
    colorInline || spacingInline || animStyle
      ? { ...colorInline, ...spacingInline, ...animStyle }
      : undefined;
  const className = [presetSkinClass, styleClass, animClass, hoverClass, parallaxClass]
    .filter(Boolean)
    .join(" ");

  const content =
    !className && !inlineStyle && !hasAnimData ? (
      <>{element}</>
    ) : (
      <div className={className || undefined} style={inlineStyle} {...animData}>
        {element}
      </div>
    );

  // W1: wrapper link — make an eligible (non-interactive) content widget a
  // sanitized clickable link. The href is allowlisted (no javascript:/data:),
  // and only eligible types are wrapped so we never nest anchors/buttons.
  if (isWrapperLinkEligible(widget.type)) {
    const linkAttrs = getWrapperLinkAttributes(widget.advanced?.wrapperLink);
    if (linkAttrs) {
      return (
        <a {...linkAttrs} className="cms-wrapper-link">
          {content}
        </a>
      );
    }
  }

  return content;
}
