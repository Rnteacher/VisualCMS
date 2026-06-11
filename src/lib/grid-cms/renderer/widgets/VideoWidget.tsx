import type { VideoWidgetProps } from "@/lib/grid-cms/schema";
import {
  getMediaAspectRatioClass,
  normalizeVideoProps,
} from "@/lib/grid-cms/embed-utils";
import { he } from "@/lib/i18n/he";

type Props = {
  props: VideoWidgetProps;
};

export function VideoWidget({ props }: Props) {
  const normalized = normalizeVideoProps(props);
  const ratioClass = getMediaAspectRatioClass(normalized.aspectRatio);
  const title =
    normalized.title?.trim() ||
    he.admin.pages.detail.structuredEditor.widgetEditor.video.titleFallback;

  if (!normalized.src) {
    return (
      <div
        className={`flex min-h-32 items-center justify-center rounded-lg border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f8fafc)] px-4 text-center ${ratioClass}`}
      >
        <span className="text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {he.admin.pages.detail.structuredEditor.widgetEditor.video.placeholder}
        </span>
      </div>
    );
  }

  return (
    <figure>
      <div
        className={`overflow-hidden rounded-lg bg-black ${ratioClass}`}
      >
        <video
          className="h-full w-full"
          title={title}
          controls={normalized.controls}
          autoPlay={normalized.autoplay}
          muted={normalized.muted}
          loop={normalized.loop}
          playsInline={normalized.playsInline}
          poster={normalized.posterUrl || undefined}
          preload="metadata"
        >
          <source src={normalized.src} />
        </video>
      </div>
      {normalized.title ? (
        <figcaption className="mt-2 text-sm leading-6 text-[var(--cms-color-muted-text,#64748b)]">
          {normalized.title}
        </figcaption>
      ) : null}
    </figure>
  );
}
