import { he } from "@/lib/i18n/he";
import { applyHrefPrefix } from "./inspector-helpers";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;

const HREF_PREFIX_BUTTONS = [
  { prefix: "https://", labelKey: "https" as const },
  { prefix: "/", labelKey: "slash" as const },
  { prefix: "#", labelKey: "hash" as const },
  { prefix: "mailto:", labelKey: "mailto" as const },
];

type Props = {
  value: string;
  onApply: (next: string) => void;
};

export function HrefPrefixButtons({ value, onApply }: Props) {
  const pfx = t.hrefPrefix;
  return (
    <div dir="ltr" className="flex flex-wrap items-center gap-1 pt-0.5">
      <span className="text-xs text-zinc-400">{pfx.label}</span>
      {HREF_PREFIX_BUTTONS.map(({ prefix, labelKey }) => (
        <button
          key={prefix}
          type="button"
          onClick={() => onApply(applyHrefPrefix(value, prefix))}
          className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-xs text-zinc-500 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
        >
          {pfx[labelKey]}
        </button>
      ))}
    </div>
  );
}
