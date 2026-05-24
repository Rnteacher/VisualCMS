import type {
  CtaWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";
import { CtaWidget } from "./widgets/CtaWidget";
import { HeroWidget } from "./widgets/HeroWidget";
import { ImageWidget } from "./widgets/ImageWidget";
import { RichTextWidget } from "./widgets/RichTextWidget";

// ---------------------------------------------------------------------------
// Media asset URL resolution helpers
// ---------------------------------------------------------------------------

/**
 * Returns the best usable URL from a resolved media asset, in preference
 * order: preview_url → thumbnail_url → download_url.
 *
 * Returns `null` when no URL is stored on the asset (all three are null).
 */
function pickAssetUrl(asset: MediaAsset): string | null {
  return asset.preview_url ?? asset.thumbnail_url ?? asset.download_url;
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

// ---------------------------------------------------------------------------
// WidgetRenderer
// ---------------------------------------------------------------------------

/**
 * Renders a single widget instance.
 *
 * When `mediaAssets` is provided, Image and Hero widgets resolve their
 * effective URLs from the map before rendering.  Widget components
 * (ImageWidget, HeroWidget) remain unaware of media assets and always
 * receive fully-resolved URL strings.
 */
export function WidgetRenderer({
  widget,
  mediaAssets,
}: {
  widget: WidgetInstance;
  mediaAssets?: MediaAssetMap;
}) {
  switch (widget.type) {
    case "hero": {
      const props = widget.props as HeroWidgetProps;
      const resolvedBackground = resolveHeroBackground(props, mediaAssets);
      return (
        <HeroWidget
          props={{ ...props, backgroundImageUrl: resolvedBackground }}
        />
      );
    }
    case "richText":
      return <RichTextWidget props={widget.props as RichTextWidgetProps} />;
    case "image": {
      const props = widget.props as ImageWidgetProps;
      const resolvedSrc = resolveImageSrc(props, mediaAssets);
      return <ImageWidget props={{ ...props, src: resolvedSrc }} />;
    }
    case "cta":
      return <CtaWidget props={widget.props as CtaWidgetProps} />;
    default:
      return null;
  }
}
