import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split("=")),
);

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } },
);

const rawKeys = new Set(["x", "y", "w", "h"]);
const breakpoints = ["desktop", "tablet", "mobile"];

function validateLayout(layout, label) {
  const errors = [];
  if (!layout || layout.version !== 1 || !Array.isArray(layout.sections)) {
    errors.push(`${label}: invalid layout root`);
    return errors;
  }

  const sectionIds = new Set();
  const widgetIds = new Set();
  for (const [index, section] of layout.sections.entries()) {
    if (sectionIds.has(section.id)) errors.push(`${label}: duplicate section ${section.id}`);
    sectionIds.add(section.id);

    const localWidgetIds = new Set((section.widgets ?? []).map((widget) => widget.id));
    for (const widget of section.widgets ?? []) {
      if (widgetIds.has(widget.id)) errors.push(`${label}: duplicate widget ${widget.id}`);
      widgetIds.add(widget.id);
    }

    for (const bp of breakpoints) {
      const placements = section.layouts?.[bp];
      if (!Array.isArray(placements)) {
        errors.push(`${label}: section ${index} missing ${bp}`);
        continue;
      }
      for (const placement of placements) {
        for (const key of Object.keys(placement)) {
          if (rawKeys.has(key)) errors.push(`${label}: raw ${key}`);
        }
        if (!localWidgetIds.has(placement.widgetId)) {
          errors.push(`${label}: orphan placement ${placement.widgetId}`);
        }
      }
      for (const id of localWidgetIds) {
        if (!placements.some((placement) => placement.widgetId === id)) {
          errors.push(`${label}: widget ${id} missing ${bp}`);
        }
      }
    }
  }
  return errors;
}

const pageChecks = [
  ["cards-retry-scratch", ["הפקה וקולנוע", "מנטורינג אישי"]],
  ["home-draft", ["הפקה וקולנוע", "מייקרס ויצירה", "info@chamama.org"]],
  ["about", ["מנטורינג אישי", "מאסטרים מקצועיים", "info@chamama.org"]],
];

const errors = [];
const previews = [];

for (const [slug, texts] of pageChecks) {
  const { data, error } = await supabase
    .from("pages")
    .select("slug,layout,status")
    .eq("slug", slug)
    .single();
  if (error) {
    errors.push(`${slug}: ${error.message}`);
  } else {
    errors.push(...validateLayout(data.layout, slug));
  }

  const response = await fetch(`http://localhost:3000/preview/${slug}`);
  const html = await response.text();
  if (response.status !== 200) errors.push(`${slug}: preview ${response.status}`);
  if (html.includes("react-grid-layout")) errors.push(`${slug}: public preview contains RGL`);
  if (html.includes("Cannot read properties of undefined")) errors.push(`${slug}: runtime marker`);
  for (const text of texts) {
    if (!html.includes(text)) errors.push(`${slug}: missing ${text}`);
  }
  previews.push({ slug, status: response.status, bytes: html.length });
}

const { data: patterns, error: patternError } = await supabase
  .from("section_patterns")
  .select("name,category,section_json,is_archived")
  .eq("is_archived", false)
  .eq("category", "cards");

if (patternError) {
  errors.push(patternError.message);
} else {
  for (const pattern of patterns) {
    errors.push(
      ...validateLayout({ version: 1, sections: pattern.section_json }, `pattern ${pattern.name}`),
    );
  }
}

console.log(
  JSON.stringify(
    {
      ok: errors.length === 0,
      errors,
      previews,
      activeCardsPatterns: patterns?.map((pattern) => pattern.name) ?? [],
    },
    null,
    2,
  ),
);

if (errors.length) process.exit(1);
