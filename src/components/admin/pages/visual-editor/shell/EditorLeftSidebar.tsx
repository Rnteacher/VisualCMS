"use client";

/**
 * EditorLeftSidebar — Phase X7O-G
 *
 * Visually-right panel (RTL) matching the Claude Design widget library panel.
 * Includes:
 *   - Search field (local filter, no server calls)
 *   - Grouped widget categories with compact titles
 *   - 2-column widget tile grid with icons, labels, and subtle legacy badges
 *   - Layer navigator (collapsible)
 *   - Responsive tools (collapsible)
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 * owns: search query string (local UI state).
 */

import { useState } from "react";
import type { ReactNode } from "react";
import type {
  BreakpointName,
  GridSection,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { EditorNavigatorPanel } from "../EditorNavigatorPanel";
import { InsertSectionPatternPanel } from "../section-patterns/InsertSectionPatternPanel";
import { InsertLinkedComponentPanel } from "../linked-components/InsertLinkedComponentPanel";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor;
const responsiveToolsT = t.responsiveTools;
const visualEditorT = he.admin.pages.detail.visualEditor;
const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
const widgetDescriptions = he.admin.pages.detail.structuredEditor.widgetDescriptions;
const widgetSearchKeywords = he.admin.pages.detail.structuredEditor.widgetSearchKeywords;
const widgetPaletteGroups = he.admin.pages.detail.structuredEditor.widgetPaletteGroups;
const widgetLegacyHints = he.admin.pages.detail.structuredEditor.widgetLegacyHints;
const widgetPaletteBadges = he.admin.pages.detail.structuredEditor.widgetPaletteBadges;

export const WIDGET_PALETTE_GROUPS: { id: string; widgetTypes: WidgetType[] }[] = [
  {
    id: "base",
    widgetTypes: [
      "heading",
      "text",
      "richText",
      "button",
      "image",
      "divider",
      "spacer",
      "icon",
      "shape",
      "badge",
      "dynamicField",
    ],
  },
  {
    id: "structure",
    widgetTypes: [
      "list",
      "table",
      "chart",
      "featureList",
      "timeline",
      "faq",
      "anchorMenu",
      "nav",
      "alert",
      "form",
      "listing",
    ],
  },
  {
    id: "media",
    widgetTypes: ["video", "gallery", "map", "imageCompare"],
  },
  {
    id: "marketing",
    widgetTypes: ["stats", "socialLinks", "logoStrip", "testimonial", "countdown", "pricing", "progress", "rating"],
  },
  {
    id: "interactive",
    widgetTypes: ["tabs", "accordion", "cardsGrid", "carousel", "frame", "flipCard"],
  },
  {
    id: "legacy",
    widgetTypes: ["embed"],
  },
];

/**
 * W1 "freeze": legacy widgets that are still REGISTERED (so existing saved
 * layouts keep rendering + editing) but are NO LONGER INSERTABLE — they are
 * absent from `WIDGET_PALETTE_GROUPS`, so authors can't add new ones. They
 * duplicate composable widgets (hero/cta ≈ heading+text+button; cards ≈
 * cardsGrid). Data migration + full removal remain a later, owner-approved step.
 */
export const FROZEN_WIDGET_TYPES: WidgetType[] = ["hero", "cta", "cards"];

/**
 * Widget type entries with inline SVG icons and Hebrew names.
 */
export const WIDGET_ENTRIES: {
  type: WidgetType;
  icon: ReactNode;
  label: string;
}[] = [
  {
    type: "hero",
    label: widgetLabels.hero,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
        <path d="M7 8h2m4 0h4M7 11h6" />
      </svg>
    ),
  },
  {
    type: "richText",
    label: widgetLabels.richText,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6h16M4 10h16M4 14h10M4 18h6" />
      </svg>
    ),
  },
  {
    type: "heading",
    label: widgetLabels.heading,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6v12M4 12h10M14 6v12M18 10h2v8M17 18h4" />
      </svg>
    ),
  },
  {
    type: "text",
    label: widgetLabels.text,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 7h14M5 11h14M5 15h10M5 19h8" />
      </svg>
    ),
  },
  {
    type: "image",
    label: widgetLabels.image,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
    ),
  },
  {
    type: "video",
    label: widgetLabels.video,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m10 9 5 3-5 3V9Z" />
      </svg>
    ),
  },
  {
    type: "embed",
    label: widgetLabels.embed,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M8 12h8" />
        <path d="M10 9 7 12l3 3M14 9l3 3-3 3" />
      </svg>
    ),
  },
  {
    type: "gallery",
    label: widgetLabels.gallery,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    type: "button",
    label: widgetLabels.button,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="7" width="16" height="10" rx="5" />
        <path d="M9 12h6" />
      </svg>
    ),
  },
  {
    type: "divider",
    label: widgetLabels.divider,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 12h16" />
        <path d="M8 8h8M8 16h8" opacity=".45" />
      </svg>
    ),
  },
  {
    type: "spacer",
    label: widgetLabels.spacer,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 4h12M6 20h12" />
        <path d="M12 7v10" />
        <path d="m9 10 3-3 3 3M9 14l3 3 3-3" />
      </svg>
    ),
  },
  {
    type: "icon",
    label: widgetLabels.icon,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9Z" />
      </svg>
    ),
  },
  {
    type: "cta",
    label: widgetLabels.cta,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 11l19-9-9 19-2-8-8-2z" />
      </svg>
    ),
  },
  {
    type: "dynamicField",
    label: widgetLabels.dynamicField,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        <path d="M9 12h6M12 9v6" />
      </svg>
    ),
  },
  {
    type: "nav",
    label: widgetLabels.nav,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="15" y2="18" />
      </svg>
    ),
  },
  {
    type: "cards",
    label: widgetLabels.cards,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="2" width="9" height="9" rx="1.5" />
        <rect x="13" y="2" width="9" height="9" rx="1.5" />
        <rect x="2" y="13" width="9" height="9" rx="1.5" />
        <rect x="13" y="13" width="9" height="9" rx="1.5" />
      </svg>
    ),
  },
  {
    type: "cardsGrid",
    label: widgetLabels.cardsGrid,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2.5" y="4" width="5" height="16" rx="1.2" />
        <rect x="9.5" y="4" width="5" height="16" rx="1.2" />
        <rect x="16.5" y="4" width="5" height="16" rx="1.2" />
        <path d="M18 14.5a2 2 0 0 1 2-2M20.5 16.5a2 2 0 0 1-2 2" />
      </svg>
    ),
  },
  {
    type: "tabs",
    label: widgetLabels.tabs,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="6" width="18" height="14" rx="2" />
        <path d="M3 10h18" />
        <path d="M7 6V4h5v2" />
      </svg>
    ),
  },
  {
    type: "accordion",
    label: widgetLabels.accordion,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="18" height="4" rx="1" />
        <rect x="3" y="10" width="18" height="4" rx="1" />
        <path d="M16 12h2" />
        <rect x="3" y="16" width="18" height="4" rx="1" />
      </svg>
    ),
  },
  {
    type: "carousel",
    label: widgetLabels.carousel,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <path d="M3 9v6" />
        <path d="M21 9v6" />
      </svg>
    ),
  },
  {
    type: "frame",
    label: widgetLabels.frame,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <rect x="8" y="8" width="8" height="8" rx="1" />
      </svg>
    ),
  },
  {
    type: "socialLinks",
    label: widgetLabels.socialLinks,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
      </svg>
    ),
  },
  {
    type: "stats",
    label: widgetLabels.stats,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 3v18h18" />
        <rect x="7" y="11" width="3" height="6" rx="0.5" />
        <rect x="12" y="7" width="3" height="10" rx="0.5" />
        <rect x="17" y="13" width="3" height="4" rx="0.5" />
      </svg>
    ),
  },
  {
    type: "logoStrip",
    label: widgetLabels.logoStrip,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="8" width="5" height="5" rx="1" />
        <rect x="9.5" y="8" width="5" height="5" rx="1" />
        <rect x="17" y="8" width="5" height="5" rx="1" />
      </svg>
    ),
  },
  {
    type: "testimonial",
    label: widgetLabels.testimonial,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 7h4v5a4 4 0 0 1-4 4M14 7h4v5a4 4 0 0 1-4 4" />
      </svg>
    ),
  },
  {
    type: "featureList",
    label: widgetLabels.featureList,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m3 7 2 2 3-3M3 17l2 2 3-3" />
        <path d="M12 7h9M12 12h9M12 17h9" />
      </svg>
    ),
  },
  {
    type: "faq",
    label: widgetLabels.faq,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.7M12 17h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    type: "timeline",
    label: widgetLabels.timeline,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 3v18" />
        <circle cx="6" cy="7" r="2" />
        <circle cx="6" cy="17" r="2" />
        <path d="M11 7h8M11 17h8" />
      </svg>
    ),
  },
  {
    type: "map",
    label: widgetLabels.map,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
        <path d="M9 4v14M15 6v14" />
      </svg>
    ),
  },
  {
    type: "table",
    label: widgetLabels.table,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="1.5" />
        <path d="M3 9h18M3 14h18M9 4v16M15 4v16" />
      </svg>
    ),
  },
  {
    type: "badge",
    label: widgetLabels.badge,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 7h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8Z" />
        <path d="M8 11h8" />
      </svg>
    ),
  },
  {
    type: "list",
    label: widgetLabels.list,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    ),
  },
  {
    type: "anchorMenu",
    label: widgetLabels.anchorMenu,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 7h14M5 12h14M5 17h10" />
        <path d="m15 16 2 2 4-4" />
      </svg>
    ),
  },
  {
    type: "shape",
    label: widgetLabels.shape,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3c3-1 7 1 8 5s-1 8-5 9-9-1-10-5 4-8 7-9z" />
      </svg>
    ),
  },
  {
    type: "chart",
    label: widgetLabels.chart,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 3v18h18" />
        <rect x="7" y="11" width="3" height="6" rx="0.5" />
        <rect x="12" y="7" width="3" height="10" rx="0.5" />
        <rect x="17" y="13" width="3" height="4" rx="0.5" />
      </svg>
    ),
  },
  {
    type: "countdown",
    label: widgetLabels.countdown,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5M9 2h6" />
      </svg>
    ),
  },
  {
    type: "alert",
    label: widgetLabels.alert,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <path d="M12 9v4M12 17h.01" />
      </svg>
    ),
  },
  {
    type: "pricing",
    label: widgetLabels.pricing,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="5" height="16" rx="1" />
        <rect x="10" y="2" width="5" height="18" rx="1" />
        <rect x="17" y="6" width="4" height="14" rx="1" />
      </svg>
    ),
  },
  {
    type: "form",
    label: widgetLabels.form,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="18" height="4" rx="1" />
        <rect x="3" y="11" width="18" height="4" rx="1" />
        <rect x="3" y="18" width="9" height="3" rx="1" />
      </svg>
    ),
  },
  {
    type: "listing",
    label: widgetLabels.listing,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="7" height="8" rx="1" />
        <rect x="14" y="3" width="7" height="8" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    type: "progress",
    label: widgetLabels.progress,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="6" width="18" height="4" rx="2" />
        <rect x="3" y="6" width="11" height="4" rx="2" fill="currentColor" stroke="none" />
        <rect x="3" y="14" width="18" height="4" rx="2" />
        <rect x="3" y="14" width="7" height="4" rx="2" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    type: "rating",
    label: widgetLabels.rating,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden>
        <path d="M12 2l2.9 6.26L21.6 9.27l-4.8 4.68 1.13 6.6L12 17.5 6.07 20.55l1.13-6.6-4.8-4.68 6.7-1.01L12 2z" />
      </svg>
    ),
  },
  {
    type: "imageCompare",
    label: widgetLabels.imageCompare,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M12 4v16" />
        <path d="M8 10l-2 2 2 2M16 10l2 2-2 2" />
      </svg>
    ),
  },
  {
    type: "flipCard",
    label: widgetLabels.flipCard,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M9 9l-2 3 2 3M15 9l2 3-2 3" />
      </svg>
    ),
  },
];

/** Responsive copy button pairs: [from, to]. */
const COPY_PAIRS: [BreakpointName, BreakpointName][] = [
  ["desktop", "tablet"],
  ["desktop", "mobile"],
  ["tablet", "mobile"],
];

function copyPairLabel(from: BreakpointName, to: BreakpointName): string {
  if (from === "desktop" && to === "tablet")
    return responsiveToolsT.copyDesktopToTablet;
  if (from === "desktop" && to === "mobile")
    return responsiveToolsT.copyDesktopToMobile;
  return responsiveToolsT.copyTabletToMobile;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  sections: GridSection[];
  selectedSectionId: string | null;
  selectedSectionIndex: number;
  selectedWidgetId: string | null;
  onSelectSection: (sectionId: string) => void;
  onSelectWidget: (sectionId: string, widgetId: string) => void;
  onAddSection: () => void;
  onCopyBreakpointLayout: (from: BreakpointName, to: BreakpointName) => void;
  /** Called with cloned sections ready to insert — Phase 6AD. */
  onInsertSections: (sections: GridSection[]) => void;
  /** Called with a published reusable component id + name to insert it as a
   *  sealed componentInstance widget — Phase X5.7. */
  onInsertComponent?: (componentId: string, name: string) => void | Promise<void>;
  /** Components can opt out to prevent nested linked component authoring. */
  allowComponentInstances?: boolean;
  showLinkedComponents?: boolean;
  /** Restrict the palette to these widget types. Undefined = all. */
  allowedWidgetTypes?: WidgetType[];
  /**
   * When false, hides the host-only collapsible tools (navigator, responsive
   * tools, section patterns). Used by the focused nested-panel editing mode
   * (X7L-E) so the SAME palette renders a panel-scoped widget list instead of a
   * separate nested-only palette. Default true.
   */
  showHostTools?: boolean;
  /** Optional context label shown above the widget grid (e.g. nested panel). */
  paletteContextLabel?: string;
  /** Optional context helper shown under the context label. */
  paletteContextHelper?: string;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorLeftSidebar({
  sections,
  selectedSectionId,
  selectedSectionIndex,
  selectedWidgetId,
  onSelectSection,
  onSelectWidget,
  onAddSection,
  onCopyBreakpointLayout,
  onInsertSections,
  onInsertComponent,
  allowComponentInstances = true,
  showLinkedComponents = true,
  allowedWidgetTypes,
  showHostTools = true,
  paletteContextLabel,
  paletteContextHelper,
}: Props) {
  const [search, setSearch] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [responsiveOpen, setResponsiveOpen] = useState(false);
  const [patternsOpen, setPatternsOpen] = useState(false);
  const [linkedOpen, setLinkedOpen] = useState(false);

  const allowedTypeSet = allowedWidgetTypes
    ? new Set<WidgetType>(allowedWidgetTypes)
    : null;

  const filteredWidgets = WIDGET_ENTRIES.filter((w) => {
    if (!allowComponentInstances && w.type === "componentInstance") return false;
    if (allowedTypeSet && !allowedTypeSet.has(w.type)) return false;

    const label = w.label;
    const description = (widgetDescriptions as Record<string, string>)[w.type] || "";
    const keywords: readonly string[] = (widgetSearchKeywords as any)[w.type] || [];
    const typeId = w.type;

    if (!search) return true;

    const searchLower = search.toLowerCase();
    const matchesLabel = label.toLowerCase().includes(searchLower);
    const matchesDescription = description.toLowerCase().includes(searchLower);
    const matchesKeywords = keywords.some((k) => k.toLowerCase().includes(searchLower));
    const matchesTypeId = typeId.toLowerCase().includes(searchLower);

    return matchesLabel || matchesDescription || matchesKeywords || matchesTypeId;
  });

  const groups = WIDGET_PALETTE_GROUPS.map((group) => {
    const widgets = group.widgetTypes
      .map((type) => filteredWidgets.find((w) => w.type === type))
      .filter((w): w is NonNullable<typeof w> => !!w);
    return {
      id: group.id,
      widgets,
    };
  }).filter((g) => g.widgets.length > 0);

  return (
    <aside className="flex w-[272px] shrink-0 flex-col overflow-hidden border-e border-gray-200 bg-white">
      {/* Panel header */}
      <div className="shrink-0 border-b border-gray-100 px-4 pt-3 pb-2.5">
        <div className="flex items-baseline justify-between">
          <p className="text-[13px] font-bold text-slate-900">
            {t.widgetLibrary}
          </p>
          <span className="text-[11px] text-slate-400">{t.dragToCanvas}</span>
        </div>

        {/* Search */}
        <div className="relative mt-2.5">
          <div className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-slate-400">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.widgetSearchPlaceholder}
            className="w-full rounded-md border border-gray-200 bg-gray-50 py-1.5 pe-8 ps-3 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400"
            dir="rtl"
          />
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-auto">
        {/* Nested-panel editing context (X7L-E) — same palette, scoped label. */}
        {paletteContextLabel ? (
          <div className="border-b border-gray-100 bg-indigo-50/60 px-4 py-2.5">
            <p className="text-[12px] font-semibold text-indigo-700">
              {paletteContextLabel}
            </p>
            {paletteContextHelper ? (
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                {paletteContextHelper}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Widget grid */}
        <div className="px-4 py-3">
          {groups.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              {search}…
            </p>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => {
                const groupMeta = (widgetPaletteGroups as any)[group.id];
                const groupTitle = groupMeta?.title || group.id;

                return (
                  <div key={group.id} className="flex flex-col gap-2">
                    {/* Group Header */}
                    <div className="flex items-center justify-between border-b border-gray-100 pb-1">
                      <h3 className="text-[12px] font-bold leading-none text-slate-800">
                        {groupTitle}
                      </h3>
                      <span className="text-[10px] font-medium leading-none text-slate-400">
                        {group.widgets.length}
                      </span>
                    </div>

                    {/* Group Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      {group.widgets.map(({ type, icon, label }) => {
                        const description = (widgetDescriptions as Record<string, string>)[type] || label;
                        const legacyHint = (widgetLegacyHints as Record<string, string>)[type];
                        const isLegacy = type === "cards" || type === "hero" || type === "cta";
                        const badgeText = isLegacy
                          ? (widgetPaletteBadges as Record<string, string>).legacy
                          : "";

                        return (
                          <div
                            key={type}
                            draggable
                            title={legacyHint ? `${description}\n\n${legacyHint}` : description}
                            onDragStart={(e) => {
                              e.dataTransfer.setData("application/x-widget-type", type);
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            className={`group relative flex min-h-[74px] cursor-grab flex-col items-center justify-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-2.5 text-center transition-all active:cursor-grabbing hover:border-indigo-300 hover:bg-indigo-50 select-none ${
                              group.id === "legacy" ? "opacity-75 hover:opacity-100 border-dashed" : ""
                            }`}
                          >
                            {/* Tiny legacy badge */}
                            {badgeText && (
                              <span className="absolute top-1 end-1 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold leading-none text-amber-800">
                                {badgeText}
                              </span>
                            )}

                            <span className="text-slate-500 transition-colors group-hover:text-indigo-600">
                              {icon}
                            </span>
                            <span className="max-w-full text-[11px] font-bold leading-tight text-slate-700 group-hover:text-indigo-700">
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Drag hint (compact) */}
          <p className="mt-3 text-[11px] leading-5 text-slate-400">
            {selectedSectionIndex >= 0
              ? `${t.selectedSection}: ${visualEditorT.sectionLabel} ${selectedSectionIndex + 1} · ${t.dragToCanvas}`
              : t.dragToCanvas}
          </p>
        </div>

        {/* Navigator — collapsible (host-only) */}
        {showHostTools && (
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {t.navigator.title}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${navOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {navOpen && (
            <div className="px-4 pb-3">
              <EditorNavigatorPanel
                sections={sections}
                selectedSectionId={selectedSectionId}
                selectedWidgetId={selectedWidgetId}
                onSelectSection={onSelectSection}
                onSelectWidget={onSelectWidget}
              />
            </div>
          )}
        </div>
        )}

        {/* Responsive tools — collapsible (host-only) */}
        {showHostTools && (
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setResponsiveOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {responsiveToolsT.title}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${responsiveOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {responsiveOpen && (
            <div className="px-4 pb-4">
              <p className="mb-2 text-[11px] leading-5 text-slate-400">
                {responsiveToolsT.overwriteNote}
              </p>
              <div className="grid gap-1.5">
                {COPY_PAIRS.map(([from, to]) => (
                  <button
                    key={`${from}-${to}`}
                    type="button"
                    onClick={() => onCopyBreakpointLayout(from, to)}
                    className="rounded border border-gray-200 bg-white px-3 py-1.5 text-right text-[11.5px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {copyPairLabel(from, to)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        )}

        {/* Section patterns — collapsible (Phase 6AD, host-only) */}
        {showHostTools && (
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setPatternsOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {t.sectionPattern.patternsPanelTitle}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${patternsOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {patternsOpen && (
            <div className="px-4 pb-4">
              <p className="mb-2 text-[11px] leading-5 text-slate-400">
                {t.sectionPattern.patternsPanelDescription}
              </p>
              <InsertSectionPatternPanel onInsertSections={onInsertSections} />
            </div>
          )}
        </div>
        )}

        {/* Linked reusable components — collapsible (Phase X5.7) */}
        {showLinkedComponents && onInsertComponent ? (
          <div className="border-t border-gray-100">
            <button
              type="button"
              onClick={() => setLinkedOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-left"
            >
              <span className="text-[12.5px] font-semibold text-slate-700">
                {t.linkedComponent.myElementsTitle}
              </span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`shrink-0 text-slate-400 transition-transform ${linkedOpen ? "rotate-0" : "-rotate-90"}`}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {linkedOpen && (
              <div className="px-4 pb-4">
                <p className="mb-2 text-[11px] leading-5 text-slate-400">
                  {t.linkedComponent.myElementsDescription}
                </p>
                <InsertLinkedComponentPanel
                  onInsertComponent={onInsertComponent}
                  onInsertSections={onInsertSections}
                />
              </div>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
