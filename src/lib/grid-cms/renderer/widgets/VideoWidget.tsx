import type { VideoWidgetProps } from "@/lib/grid-cms/schema";
import {
  detectVideoSource,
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
  const videoT = he.admin.pages.detail.structuredEditor.widgetEditor.video;
  const title = normalized.title?.trim() || videoT.titleFallback;

  // Video unification (W1): a YouTube/Vimeo URL renders as a privacy-friendly
  // iframe; a direct/uploaded URL renders as a native <video>; anything else is
  // an empty placeholder.
  const source = detectVideoSource(normalized.src, normalized.privacyEnhanced);

  if (source.kind === "none") {
    return (
      <div
        className={`flex min-h-32 items-center justify-center rounded-lg border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f8fafc)] px-4 text-center ${ratioClass}`}
      >
        <span className="text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {videoT.placeholder}
        </span>
      </div>
    );
  }

  if (source.kind === "embed") {
    return (
      <figure>
        <div
          data-widget="video"
          data-video-kind="embed"
          className={`overflow-hidden rounded-lg bg-black ${ratioClass}`}
        >
          <iframe
            src={source.embedSrc}
            title={title}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        {normalized.title ? (
          <figcaption className="mt-2 text-sm leading-6 text-[var(--cms-color-muted-text,#64748b)]">
            {normalized.title}
          </figcaption>
        ) : null}
      </figure>
    );
  }

  return (
    <figure>
      <div
        data-widget="video"
        data-video-kind="file"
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
          <source src={source.fileSrc} />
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
