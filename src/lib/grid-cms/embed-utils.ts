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

/** Builds the iframe src for a known provider + id. Pure; shared by both paths. */
export function buildEmbedSrcFor(
  provider: EmbedProvider,
  videoId: string,
  privacyEnhanced: boolean,
): string {
  if (provider === "youtube") {
    const host = privacyEnhanced ? "www.youtube-nocookie.com" : "www.youtube.com";
    return `https://${host}/embed/${videoId}`;
  }
  return `https://player.vimeo.com/video/${videoId}`;
}

export function buildEmbedSrc(props: unknown): string | null {
  const normalized = normalizeEmbedProps(props);
  if (!normalized.provider || !normalized.videoId) return null;
  return buildEmbedSrcFor(normalized.provider, normalized.videoId, normalized.privacyEnhanced === true);
}

/** Canonical share URL for a parsed provider video (used by the embed→video converter). */
export function canonicalProviderUrl(provider: EmbedProvider, videoId: string): string {
  return provider === "youtube"
    ? `https://www.youtube.com/watch?v=${videoId}`
    : `https://vimeo.com/${videoId}`;
}

/**
 * Video unification (W1): classifies a video `src` into a YouTube/Vimeo iframe
 * embed, a direct file, or nothing. Reuses `parseEmbedUrl` (provider detection)
 * and `isSafeVideoUrl` (file safety). Pure.
 */
export type VideoSource =
  | { kind: "embed"; provider: EmbedProvider; embedSrc: string }
  | { kind: "file"; fileSrc: string }
  | { kind: "none" };

export function detectVideoSource(
  src: string | undefined,
  privacyEnhanced = false,
): VideoSource {
  const value = typeof src === "string" ? src.trim() : "";
  if (!value) return { kind: "none" };
  const parsed = parseEmbedUrl(value);
  if (parsed) {
    return {
      kind: "embed",
      provider: parsed.provider,
      embedSrc: buildEmbedSrcFor(parsed.provider, parsed.videoId, privacyEnhanced),
    };
  }
  if (isSafeVideoUrl(value)) return { kind: "file", fileSrc: value };
  return { kind: "none" };
}

/**
 * Converts legacy `embed` widget props into unified `video` props (W1). The
 * resulting video `src` is a URL that `detectVideoSource` resolves back to the
 * SAME iframe, so the rendered output is unchanged for valid embeds. Pure.
 */
export function embedToVideoProps(embedProps: unknown): VideoWidgetProps {
  const e = normalizeEmbedProps(embedProps);
  let src = "";
  if (e.url && parseEmbedUrl(e.url)) {
    src = e.url;
  } else if (e.provider && e.videoId) {
    src = canonicalProviderUrl(e.provider, e.videoId);
  }
  return normalizeVideoProps({
    src,
    title: e.title,
    aspectRatio: e.aspectRatio,
    privacyEnhanced: e.privacyEnhanced === true,
  });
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
    privacyEnhanced: raw.privacyEnhanced === true,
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
