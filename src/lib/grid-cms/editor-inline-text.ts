/**
 * editor-inline-text.ts — pure core for E5 inline (on-canvas) text editing.
 *
 * The visual editor lets an author edit a widget's primary text directly on the
 * canvas (a `contentEditable` overlay) instead of via the inspector. This module
 * owns the SAFE-BY-CONSTRUCTION part: which widgets are inline-editable + on
 * which prop, how raw `contentEditable` text is sanitised into a stored value,
 * and how that value is applied back (immutably) to a widget / section.
 *
 * Pure: no React, no DOM, no I/O. Type-only schema imports keep it assertable.
 * The client overlay (`InlineTextEditable.tsx`) is the thin, owner-verified shell
 * on top — it only reads text out of the DOM and calls into here.
 */

import type { GridSection, WidgetInstance } from "./schema";

/** Describes the one inline-editable text prop a widget type exposes. */
export type InlineTextField = {
  /** The prop key holding the primary text (e.g. "text", "label"). */
  prop: string;
  /** Multiline keeps newlines (block text); single-line collapses whitespace. */
  multiline: boolean;
  /** Hard cap on the stored length. */
  maxLen: number;
};

/**
 * The inline-editable widget types and their text prop. Deliberately small: the
 * widgets whose primary content is ONE plain-text string the renderer emits
 * verbatim. Rich/structured text (`richText`) and composite widgets keep using
 * the inspector.
 */
const INLINE_TEXT_REGISTRY: Record<string, InlineTextField> = {
  text: { prop: "text", multiline: true, maxLen: 5000 },
  heading: { prop: "text", multiline: false, maxLen: 200 },
  button: { prop: "label", multiline: false, maxLen: 80 },
  // Phase B: badge is a single short plain-text label — a natural inline edit.
  badge: { prop: "text", multiline: false, maxLen: 80 },
};

/** The inline-text field descriptor for a widget type, or null if not editable. */
export function getInlineTextField(widgetType: string): InlineTextField | null {
  return INLINE_TEXT_REGISTRY[widgetType] ?? null;
}

/**
 * The BASE visual presentation of an inline-editable widget's text — the same
 * size/weight/leading/color/font the public renderer emits — so the on-canvas
 * editor can copy it onto the `contentEditable` and editing looks like editing
 * the real object (not a plain textbox). Per-widget `style` overrides ride along
 * separately via the editor's style wrapper; this is the type/base layer only.
 *
 * Pure (no React/DOM). Mirrors HeadingWidget/TextWidget/ButtonWidget classes.
 */
export type InlineTextPresentation = {
  className: string;
  /** Inline CSS (plain object; color/font tokens the renderer uses). */
  style: Record<string, string>;
};

const HEADING_LEVEL_CLASS: Record<string, string> = {
  h1: "text-4xl font-bold leading-tight tracking-normal md:text-5xl",
  h2: "text-3xl font-bold leading-tight tracking-normal md:text-4xl",
  h3: "text-2xl font-bold leading-snug tracking-normal md:text-3xl",
  h4: "text-xl font-bold leading-snug tracking-normal md:text-2xl",
};

const TEXT_COLOR_VAR = "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))";

export function getInlineTextPresentation(
  widget: Pick<WidgetInstance, "type" | "props">,
): InlineTextPresentation {
  if (widget.type === "heading") {
    const level = (widget.props as { level?: unknown }).level;
    const key = typeof level === "string" && level in HEADING_LEVEL_CLASS ? level : "h2";
    return {
      className: HEADING_LEVEL_CLASS[key],
      style: { color: TEXT_COLOR_VAR, fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)" },
    };
  }
  if (widget.type === "button") {
    return {
      className:
        "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold",
      style: {
        color: "var(--cms-color-primary-contrast, #ffffff)",
        backgroundColor: "var(--cms-color-primary, #4f46e5)",
        fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)",
      },
    };
  }
  if (widget.type === "badge") {
    return {
      className:
        "inline-flex items-center rounded-full px-2.5 py-1 text-sm font-medium ring-1 ring-inset ring-[var(--cms-color-border,#e5e7eb)]",
      style: { color: TEXT_COLOR_VAR, fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)" },
    };
  }
  // text (and any future block-text widget)
  return {
    className: "text-base leading-7",
    style: { color: TEXT_COLOR_VAR, fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)" },
  };
}

/** True when a widget type supports on-canvas inline text editing. */
export function isInlineTextEditable(widgetType: string): boolean {
  return Object.prototype.hasOwnProperty.call(INLINE_TEXT_REGISTRY, widgetType);
}

/** Read a widget's current inline text (""; never throws / never undefined). */
export function getInlineTextValue(widget: Pick<WidgetInstance, "type" | "props">): string {
  const field = getInlineTextField(widget.type);
  if (!field) return "";
  const value = (widget.props as Record<string, unknown>)[field.prop];
  return typeof value === "string" ? value : "";
}

// Strip control chars except tab/newline (CR is normalised away first).
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Turn raw `contentEditable` text into a stored value: normalise newlines, strip
 * control chars, then either collapse to a single line (whitespace runs -> one
 * space) or tidy block text (trailing spaces per line dropped, 3+ blank lines
 * capped at one, leading/trailing whitespace trimmed). Finally capped to length.
 * Pure; total over any input.
 */
export function sanitizeInlineText(raw: string, field: InlineTextField): string {
  if (typeof raw !== "string") return "";
  let s = raw.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");

  if (field.multiline) {
    s = s
      .replace(/[ \t]+\n/g, "\n") // drop trailing spaces on each line
      .replace(/\n{3,}/g, "\n\n") // cap blank-line runs
      .replace(/^\s+/, "") // trim leading whitespace
      .replace(/\s+$/, ""); // trim trailing whitespace
  } else {
    s = s.replace(/\s+/g, " ").trim();
  }

  return s.length > field.maxLen ? s.slice(0, field.maxLen) : s;
}

/**
 * Apply raw inline-edited text to a widget, returning a NEW widget (input never
 * mutated). A non-editable widget, or a no-op edit (sanitised value unchanged),
 * returns the SAME reference — so callers can skip history churn cheaply.
 */
export function applyInlineText(widget: WidgetInstance, raw: string): WidgetInstance {
  const field = getInlineTextField(widget.type);
  if (!field) return widget;
  const value = sanitizeInlineText(raw, field);
  const current = (widget.props as Record<string, unknown>)[field.prop];
  if (current === value) return widget;
  return {
    ...widget,
    props: { ...(widget.props as Record<string, unknown>), [field.prop]: value } as WidgetInstance["props"],
  };
}

/**
 * Apply an inline edit to one widget within a section, by id. Returns the SAME
 * section reference when nothing changed (unknown id, non-editable, or no-op).
 */
export function applyInlineTextToSection(
  section: GridSection,
  widgetId: string,
  raw: string,
): GridSection {
  let changed = false;
  const widgets = section.widgets.map((w) => {
    if (w.id !== widgetId) return w;
    const next = applyInlineText(w, raw);
    if (next !== w) changed = true;
    return next;
  });
  return changed ? { ...section, widgets } : section;
}
