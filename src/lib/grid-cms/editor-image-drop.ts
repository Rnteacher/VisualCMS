/**
 * editor-image-drop.ts — pure core for E5 image drop/paste.
 *
 * Two concerns, both pure + assertable:
 *   1. Validate a dropped/pasted item as an acceptable image (MIME + size), so
 *      the editor only uploads real images within the same bound the media
 *      upload route enforces.
 *   2. Insert an `image` widget (referencing the uploaded asset / a src) into a
 *      section — reusing the canonical `addWidgetToSection` placement logic, then
 *      patching the new widget's image props. Immutable.
 *
 * The actual upload (file → Drive → media_assets) is the existing owner-gated
 * `/admin/media/upload` route; this module never touches the network.
 */

import type { GridSection, ImageWidgetProps, WidgetInstance } from "./schema";
import { addWidgetToSection } from "./editor-utils";

/** Matches the media upload route's image bound (`MAX_UPLOAD_BYTES`). */
export const MAX_IMAGE_DROP_BYTES = 25 * 1024 * 1024;
const IMAGE_MIME_PREFIX = "image/";

/** The subset of `File` this module needs (keeps it DOM-free + assertable). */
export type DroppedFileLike = { type: string; size: number; name?: string };

/** True when a dropped/pasted file is an image within the size bound. */
export function isAcceptedImageFile(file: DroppedFileLike | null | undefined): boolean {
  if (!file || typeof file.type !== "string" || typeof file.size !== "number") return false;
  return (
    file.type.toLowerCase().startsWith(IMAGE_MIME_PREFIX) &&
    file.size > 0 &&
    file.size <= MAX_IMAGE_DROP_BYTES
  );
}

/** First acceptable image in a list (e.g. a drop's `DataTransfer.files`), or null. */
export function pickImageFile<T extends DroppedFileLike>(files: readonly T[]): T | null {
  for (const file of files) {
    if (isAcceptedImageFile(file)) return file;
  }
  return null;
}

export type ImageInsert = {
  /** Registered media asset id (preferred by the renderer over `src`). */
  mediaAssetId?: string | null;
  /** Raw URL fallback. */
  src?: string;
  /** Alt text. */
  alt?: string;
};

/**
 * Append an `image` widget (carrying the given asset/src) to a section, reusing
 * the canonical placement logic so it lands like any other added widget. Returns
 * the new section + the new widget's id. Input never mutated.
 */
export function insertImageWidgetIntoSection(
  section: GridSection,
  insert: ImageInsert,
): { section: GridSection; widgetId: string } {
  const layout = addWidgetToSection({ version: 1, sections: [section] }, section.id, "image");
  const nextSection = layout.sections[0] ?? section;
  const newWidget = nextSection.widgets[nextSection.widgets.length - 1] as WidgetInstance;

  const baseProps = newWidget.props as ImageWidgetProps;
  const patchedProps: ImageWidgetProps = {
    ...baseProps,
    ...(insert.mediaAssetId != null ? { mediaAssetId: insert.mediaAssetId } : {}),
    ...(insert.src ? { src: insert.src } : {}),
    ...(insert.alt !== undefined ? { alt: insert.alt } : {}),
  };

  const patched: WidgetInstance = { ...newWidget, props: patchedProps };
  const widgets = nextSection.widgets.map((w) => (w.id === patched.id ? patched : w));
  return { section: { ...nextSection, widgets }, widgetId: patched.id };
}
