/**
 * widget-deep-clone.ts — per-type widget-prop deep clone (regenerate internal ids).
 *
 * Single source of truth used by BOTH the editor's duplicate-widget path
 * (`editor-utils.duplicateWidgetInLayout`) and the multi-canvas duplicate path
 * (`document-model.duplicateCanvas` via section cloning), so a duplicated widget
 * NEVER shares nested ids (container panels, gallery/stats/etc. item ids) with
 * its source. Pure: returns NEW props; never mutates input.
 *
 * Widgets not listed keep a shallow copy (their props carry no internal ids).
 */

import type { WidgetInstance, WidgetType } from "./schema";
import { deepCloneContainerWidgetProps, isContainerWidgetType } from "./container-widgets";
import { deepCloneGalleryProps } from "./gallery-utils";
import { deepCloneSocialLinksProps } from "./social-links-utils";
import { deepCloneStatsProps } from "./stats-utils";
import { deepCloneLogoStripProps } from "./logo-strip-utils";
import { deepCloneFeatureListProps } from "./feature-list-utils";
import { deepCloneFaqProps } from "./faq-utils";
import { deepCloneTimelineProps } from "./timeline-utils";
import { deepCloneTableProps } from "./table-utils";
import { deepCloneListProps } from "./list-utils";
import { deepCloneAnchorMenuProps } from "./anchor-menu-utils";
import { deepClonePricingProps } from "./pricing-utils";
import { deepCloneFormProps } from "./form-utils";
import { deepCloneProgressProps } from "./progress-utils";
import { deepCloneRichTextProps } from "./rich-text-utils";

type Props = WidgetInstance["props"];

/** Returns a deep clone of `props` with all internal ids regenerated. */
export function deepCloneWidgetProps(type: WidgetType, props: Props): Props {
  if (isContainerWidgetType(type)) {
    return deepCloneContainerWidgetProps(type, props) as Props;
  }
  switch (type) {
    case "gallery":
      return deepCloneGalleryProps(props) as Props;
    case "socialLinks":
      return deepCloneSocialLinksProps(props) as Props;
    case "stats":
      return deepCloneStatsProps(props) as Props;
    case "logoStrip":
      return deepCloneLogoStripProps(props) as Props;
    case "featureList":
      return deepCloneFeatureListProps(props) as Props;
    case "faq":
      return deepCloneFaqProps(props) as Props;
    case "timeline":
      return deepCloneTimelineProps(props) as Props;
    case "table":
      return deepCloneTableProps(props) as Props;
    case "list":
      return deepCloneListProps(props) as Props;
    case "anchorMenu":
      return deepCloneAnchorMenuProps(props) as Props;
    case "pricing":
      return deepClonePricingProps(props) as Props;
    case "form":
      return deepCloneFormProps(props) as Props;
    case "progress":
      return deepCloneProgressProps(props) as Props;
    case "richText":
      return deepCloneRichTextProps(props as { html?: string; blocks?: unknown }) as Props;
    default:
      return { ...props };
  }
}
