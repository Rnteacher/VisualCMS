import type {
  EmbedAspectRatio,
  EmbedProvider,
  EmbedWidgetProps,
  VideoAspectRatio,
  VideoWidgetProps,
} from "./schema";

export type ParsedEmbed = {
  provider: EmbedProvider;
  videoId: string;
};

export const EMBED_ASPECT_RATIOS = ["16:9", "4:3", "1:1", "9:16"] as const;
export const VIDEO_ASPECT_RATIOS = [
  "16:9",
  "4:3",
  "1:1",
  "9:16",
  "auto",
] as const;

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;
const VIMEO_ID_RE = /^[0-9]{3,20}$/;

function safeUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

function cleanYouTubeId(raw: string | null | undefined): string | null {
  const id = raw?.trim();
  if (!id || !YOUTUBE_ID_RE.test(id)) return null;
  return id;
}

function cleanVimeoId(raw: string | null | undefined): string | null {
  const id = raw?.trim();
  if (!id || !VIMEO_ID_RE.test(id)) return null;
  return id;
}

export function parseEmbedUrl(url: string): ParsedEmbed | null {
  const parsed = safeUrl(url);
  if (!parsed) return null;

  const host = normalizeHost(parsed.hostname);
  const parts = parsed.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") {
      const id = cleanYouTubeId(parsed.searchParams.get("v"));
      return id ? { provider: "youtube", videoId: id } : null;
    }
    if (parts[0] === "embed") {
      const id = cleanYouTubeId(parts[1]);
      return id ? { provider: "youtube", videoId: id } : null;
    }
    if (parts[0] === "shorts") {
      const id = cleanYouTubeId(parts[1]);
      return id ? { provider: "youtube", videoId: id } : null;
    }
    return null;
  }

  if (host === "youtu.be") {
    const id = cleanYouTubeId(parts[0]);
    return id ? { provider: "youtube", videoId: id } : null;
  }

  if (host === "vimeo.com") {
    const id = cleanVimeoId(parts[0]);
    return id ? { provider: "vimeo", videoId: id } : null;
  }

  if (host === "player.vimeo.com" && parts[0] === "video") {
    const id = cleanVimeoId(parts[1]);
    return id ? { provider: "vimeo", videoId: id } : null;
  }

  return null;
}

function isEmbedProvider(value: unknown): value is EmbedProvider {
  return value === "youtube" || value === "vimeo";
}

function normalizeEmbedAspectRatio(value: unknown): EmbedAspectRatio {
  return EMBED_ASPECT_RATIOS.includes(value as EmbedAspectRatio)
    ? (value as EmbedAspectRatio)
    : "16:9";
}

function normalizeVideoAspectRatio(value: unknown): VideoAspectRatio {
  return VIDEO_ASPECT_RATIOS.includes(value as VideoAspectRatio)
    ? (value as VideoAspectRatio)
    : "16:9";
}

export function normalizeEmbedProps(props: unknown): EmbedWidgetProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<EmbedWidgetProps>)
      : {};
  const parsedFromUrl = typeof raw.url === "string" ? parseEmbedUrl(raw.url) : null;
  const provider = parsedFromUrl?.provider ?? raw.provider;
  const videoId = parsedFromUrl?.videoId ?? raw.videoId;

  const normalizedProvider = isEmbedProvider(provider) ? provider : undefined;
  const normalizedVideoId =
    normalizedProvider === "youtube"
      ? cleanYouTubeId(videoId)
      : normalizedProvider === "vimeo"
        ? cleanVimeoId(videoId)
        : null;

  return {
    ...(normalizedProvider && normalizedVideoId
      ? { provider: normalizedProvider, videoId: normalizedVideoId }
      : {}),
    url: typeof raw.url === "string" ? raw.url : "",
    title: typeof raw.title === "string" ? raw.title : "",
    aspectRatio: normalizeEmbedAspectRatio(raw.aspectRatio),
    privacyEnhanced: raw.privacyEnhanced === true,
  };
}

export function buildEmbedSrc(props: unknown): string | null {
  const normalized = normalizeEmbedProps(props);
  if (!normalized.provider || !normalized.videoId) return null;
  if (normalized.provider === "youtube") {
    const host = normalized.privacyEnhanced
      ? "www.youtube-nocookie.com"
      : "www.youtube.com";
    return `https://${host}/embed/${normalized.videoId}`;
  }
  return `https://player.vimeo.com/video/${normalized.videoId}`;
}

export function isSafeVideoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith("/")) {
    return (
      !trimmed.startsWith("//") &&
      !trimmed.includes("\\") &&
      !/[\u0000-\u001f]/.test(trimmed)
    );
  }

  const parsed = safeUrl(trimmed);
  return parsed?.protocol === "http:" || parsed?.protocol === "https:";
}

export function normalizeVideoProps(props: unknown): VideoWidgetProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<VideoWidgetProps>)
      : {};

  const autoplay = raw.autoplay === true;
  return {
    mediaAssetId:
      typeof raw.mediaAssetId === "string" && raw.mediaAssetId.trim()
        ? raw.mediaAssetId.trim()
        : null,
    src: typeof raw.src === "string" && isSafeVideoUrl(raw.src) ? raw.src.trim() : "",
    posterMediaAssetId:
      typeof raw.posterMediaAssetId === "string" && raw.posterMediaAssetId.trim()
        ? raw.posterMediaAssetId.trim()
        : null,
    posterUrl:
      typeof raw.posterUrl === "string" && isSafeVideoUrl(raw.posterUrl)
        ? raw.posterUrl.trim()
        : "",
    title: typeof raw.title === "string" ? raw.title : "",
    controls: raw.controls !== false,
    autoplay,
    muted: autoplay ? true : raw.muted === true,
    loop: raw.loop === true,
    playsInline: raw.playsInline !== false,
    aspectRatio: normalizeVideoAspectRatio(raw.aspectRatio),
  };
}

export function getMediaAspectRatioClass(
  ratio: VideoAspectRatio | EmbedAspectRatio | undefined,
): string {
  switch (ratio) {
    case "4:3":
      return "aspect-[4/3]";
    case "1:1":
      return "aspect-square";
    case "9:16":
      return "aspect-[9/16]";
    case "auto":
      return "";
    case "16:9":
    default:
      return "aspect-video";
  }
}
