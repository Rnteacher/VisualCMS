import type { EmbedWidgetProps } from "@/lib/grid-cms/schema";
import {
  buildEmbedSrc,
  getMediaAspectRatioClass,
  normalizeEmbedProps,
} from "@/lib/grid-cms/embed-utils";
import { he } from "@/lib/i18n/he";

type Props = {
  props: EmbedWidgetProps;
};

export function EmbedWidget({ props }: Props) {
  const normalized = normalizeEmbedProps(props);
  const src = buildEmbedSrc(normalized);
  const ratioClass = getMediaAspectRatioClass(normalized.aspectRatio);
  const title =
    normalized.title?.trim() ||
    he.admin.pages.detail.structuredEditor.widgetEditor.embed.iframeTitleFallback;

  if (!src) {
    return (
      <div
        className={`flex min-h-32 items-center justify-center rounded-lg border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f8fafc)] px-4 text-center ${ratioClass}`}
      >
        <span className="text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {he.admin.pages.detail.structuredEditor.widgetEditor.embed.placeholder}
        </span>
      </div>
    );
  }

  return (
    <div
      data-widget="embed"
      className={`overflow-hidden rounded-lg bg-black ${ratioClass}`}
    >
      <iframe
        src={src}
        title={title}
        className="h-full w-full border-0"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );
}
