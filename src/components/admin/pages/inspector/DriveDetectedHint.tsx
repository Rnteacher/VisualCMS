import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;

export function DriveDetectedHint() {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-medium text-sky-700">
        {t.driveFileDetected}
      </span>
      <span className="text-zinc-500">{t.driveThumbnailPreviewNote}</span>
    </div>
  );
}
