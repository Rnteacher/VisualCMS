/**
 * nav-mobile-menu.assertions — Phase H1 (mobile nav collapse)
 *
 * Run: npx tsx src/lib/grid-cms/nav-mobile-menu.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NavWidget } from "./renderer/widgets/NavWidget";
import { he } from "@/lib/i18n/he";
import type { NavWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("nav mobile-menu assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: NavWidgetProps): string {
  return renderToStaticMarkup(createElement(NavWidget, { props }));
}

const navT = he.admin.pages.detail.structuredEditor.widgetEditor.nav;
const withLinks: NavWidgetProps = {
  title: "Site",
  links: [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Bad", href: "javascript:alert(1)" },
  ],
};

// --- structure -----------------------------------------------------------
{
  const html = render(withLinks);
  check("renders a <nav> landmark", html.includes("<nav"));
  check("title link renders", html.includes("Site"));
  check("desktop link list is inline + hidden on mobile (hidden md:flex)", html.includes("hidden") && html.includes("md:flex"));
  check("mobile drawer is a native <details data-nav-mobile> (zero JS)", html.includes("<details") && html.includes("data-nav-mobile") && html.includes("md:hidden"));
  check("mobile drawer has a <summary> toggle with an icon", html.includes("<summary") && html.includes("<svg"));
  check("summary carries the menu aria-label", html.includes(`aria-label="${navT.menuLabel}"`));
  check("links render in BOTH the desktop and mobile lists", (html.match(/About/g) ?? []).length >= 2);
  check("no <script> — native disclosure, works JS-off", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}

// --- href safety ---------------------------------------------------------
{
  const html = render(withLinks);
  check("unsafe javascript: href falls back to #", !html.includes("javascript:") && html.includes('href="#"'));
  check("safe relative href preserved", html.includes('href="/about"'));
}

// --- empties -------------------------------------------------------------
check("no links → no mobile drawer", !render({ title: "Site", links: [] }).includes("data-nav-mobile"));
check("blank-label links are filtered out", !render({ links: [{ label: "  ", href: "/" }] }).includes("data-nav-mobile"));
check("title-only nav still renders the title", render({ title: "Brand" }).includes("Brand"));

if (failures > 0) {
  console.error(`\n✗ ${failures} nav mobile-menu assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ nav mobile-menu assertions passed.");
