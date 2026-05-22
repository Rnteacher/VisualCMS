import type {
  CtaWidgetProps,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { CtaWidget } from "./widgets/CtaWidget";
import { HeroWidget } from "./widgets/HeroWidget";
import { ImageWidget } from "./widgets/ImageWidget";
import { RichTextWidget } from "./widgets/RichTextWidget";

export function WidgetRenderer({ widget }: { widget: WidgetInstance }) {
  switch (widget.type) {
    case "hero":
      return <HeroWidget props={widget.props as HeroWidgetProps} />;
    case "richText":
      return <RichTextWidget props={widget.props as RichTextWidgetProps} />;
    case "image":
      return <ImageWidget props={widget.props as ImageWidgetProps} />;
    case "cta":
      return <CtaWidget props={widget.props as CtaWidgetProps} />;
    default:
      return null;
  }
}
