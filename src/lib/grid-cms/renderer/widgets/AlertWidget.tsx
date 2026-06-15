import type { ReactNode } from "react";
import type { AlertWidgetProps } from "@/lib/grid-cms/schema";
import {
  getAlertClassName,
  getAlertRole,
  normalizeAlertVariant,
  type AlertVariant,
} from "@/lib/grid-cms/alert-utils";

/**
 * Per-variant leading icon, rendered as inline SVG so the alert widget stays
 * dependency-free (no icon-registry/lucide expansion). 20×20, currentColor.
 */
const VARIANT_ICON: Record<AlertVariant, ReactNode> = {
  info: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  ),
  success: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  ),
  warning: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  error: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6M9 9l6 6" />
    </svg>
  ),
};

/**
 * AlertWidget — public renderer for the `alert` leaf widget.
 *
 * A semantic callout box (info / success / warning / error). Pure HTML + CSS —
 * variant skins live in globals.css (`.vc-alert-<variant>`); no client JS.
 * RTL-aware via dir="rtl".
 */
export function AlertWidget({ props }: { props: AlertWidgetProps }) {
  const variant = normalizeAlertVariant(props.variant);
  const showIcon = props.showIcon !== false;
  const title = props.title?.trim();
  const text = props.text?.trim();

  return (
    <div dir="rtl" className={getAlertClassName(variant)} role={getAlertRole(variant)}>
      {showIcon ? <span className="vc-alert-icon">{VARIANT_ICON[variant]}</span> : null}
      <div className="vc-alert-body">
        {title ? <div className="vc-alert-title">{title}</div> : null}
        {text ? <div className="vc-alert-text">{text}</div> : null}
      </div>
    </div>
  );
}
