/**
 * nav-dropdown.assertions — Phase H2 (nav dropdowns / mega-menu)
 *
 * Run: npx tsx src/lib/grid-cms/nav-dropdown.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NavWidget } from "./renderer/widgets/NavWidget";
import {
  MAX_NAV_CHILDREN,
  MAX_NAV_LINKS,
  navHasDropdowns,
  navLinkHasChildren,
  normalizeNavLink,
  normalizeNavLinks,
  sanitizeNavHref,
  type NavLink,
} from "./nav-utils";
import type { NavWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("nav dropdown / mega-menu assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: NavWidgetProps): string {
  return renderToStaticMarkup(createElement(NavWidget, { props }));
}

// --- sanitizeNavHref -----------------------------------------------------
check("blank href → #", sanitizeNavHref(undefined) === "#" && sanitizeNavHref("  ") === "#");
check("relative / anchor preserved", sanitizeNavHref("/about") === "/about" && sanitizeNavHref("#s") === "#s");
check("http(s) / mailto / tel preserved", sanitizeNavHref("https://x.co") === "https://x.co" && sanitizeNavHref("mailto:a@b.co") === "mailto:a@b.co" && sanitizeNavHref("tel:123") === "tel:123");
check("javascript: rejected", sanitizeNavHref("javascript:alert(1)") === "#");
check("data: rejected", sanitizeNavHref("data:text/html,x") === "#");
check("protocol-relative // rejected", sanitizeNavHref("//evil.co") === "#");
check("backslash rejected", sanitizeNavHref("\\\\evil") === "#");
check("control byte rejected", sanitizeNavHref("/a\x00b") === "#");

// --- normalize -----------------------------------------------------------
check("normalizeNavLink drops blank-label link", normalizeNavLink({ label: "  ", href: "/" }) === null);
check("normalizeNavLink trims label/href", (() => {
  const n = normalizeNavLink({ label: " Home ", href: " /home " });
  return n?.label === "Home" && n?.href === "/home";
})());
check("normalizeNavLink filters blank-label children", (() => {
  const n = normalizeNavLink({ label: "Shop", href: "/s", children: [{ label: " ", href: "/a" }, { label: "B", href: "/b" }] });
  return n?.children?.length === 1 && n.children[0].label === "B";
})());
check("normalizeNavLink caps children at MAX_NAV_CHILDREN", (() => {
  const kids = Array.from({ length: MAX_NAV_CHILDREN + 4 }, (_, i) => ({ label: "c" + i, href: "/" + i }));
  return normalizeNavLink({ label: "M", href: "/", children: kids })?.children?.length === MAX_NAV_CHILDREN;
})());
check("normalizeNavLink drops mega when no children", (() => {
  const n = normalizeNavLink({ label: "M", href: "/", mega: true });
  return n?.children === undefined && n?.mega === undefined;
})());
check("normalizeNavLink keeps mega with children", normalizeNavLink({ label: "M", href: "/", mega: true, children: [{ label: "x", href: "/x" }] })?.mega === true);
check("normalizeNavLinks caps at MAX_NAV_LINKS", (() => {
  const many = Array.from({ length: MAX_NAV_LINKS + 3 }, (_, i) => ({ label: "L" + i, href: "/" + i }));
  return normalizeNavLinks(many).length === MAX_NAV_LINKS;
})());
check("navLinkHasChildren / navHasDropdowns", (() => {
  const flat: NavLink = { label: "A", href: "/" };
  const drop: NavLink = { label: "B", href: "/", children: [{ label: "c", href: "/c" }] };
  return !navLinkHasChildren(flat) && navLinkHasChildren(drop) && navHasDropdowns([flat, drop]) && !navHasDropdowns([flat]);
})());

// --- widget render: dropdown ---------------------------------------------
const withDropdown: NavWidgetProps = {
  title: "Site",
  links: [
    { label: "Home", href: "/" },
    {
      label: "Products",
      href: "/products",
      children: [
        { label: "Phones", href: "/products/phones" },
        { label: "Bad", href: "javascript:alert(1)" },
      ],
    },
  ],
};

{
  const html = render(withDropdown);
  check("dropdown parent renders a native <details> (zero JS)", html.includes("vc-nav-dropdown") && html.includes("<details"));
  check("dropdown summary carries a chevron svg", html.includes("vc-nav-chevron") && html.includes("<svg"));
  check("child links render in the panel", html.includes("/products/phones") && html.includes("Phones"));
  check("flat link still renders as a plain <a>", html.includes('href="/"') && html.includes("Home"));
  check("unsafe child href falls back to # (no javascript:)", !html.includes("javascript:"));
  // The dropdown child appears in BOTH the desktop and mobile lists.
  check("dropdown children render in desktop + mobile drawer", (html.match(/Phones/g) ?? []).length >= 2);
  check("no <script> — native disclosure works JS-off", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}

// --- widget render: mega -------------------------------------------------
{
  const mega: NavWidgetProps = {
    links: [
      {
        label: "Catalog",
        href: "/c",
        mega: true,
        children: [
          { label: "One", href: "/1" },
          { label: "Two", href: "/2" },
          { label: "Three", href: "/3" },
        ],
      },
    ],
  };
  const html = render(mega);
  check("mega dropdown uses a multi-column grid panel", html.includes("sm:grid-cols-3"));
  check("non-mega dropdown is single column", render(withDropdown).includes("grid-cols-1"));
}

// --- H2 menu open animation (CSS-only contract) --------------------------
{
  const css = readFileSync("src/app/globals.css", "utf8");
  // The one-shot reveal keyframe exists.
  check("globals.css declares the vc-nav-reveal keyframe", /@keyframes\s+vc-nav-reveal\b/.test(css));
  // It is applied to the panels the renderer emits (desktop div + mobile/nested ul).
  check("reveal animates the desktop dropdown panel", css.includes(".vc-nav-dropdown[open] > div"));
  check("reveal animates the mobile drawer", css.includes("[data-nav-mobile][open] > ul"));
  check("reveal animates the mobile nested group", css.includes(".vc-nav-dropdown[open] > ul"));
  check("reveal uses the vc-nav-reveal animation", /animation:\s*vc-nav-reveal/.test(css));
  // Reduced-motion disables the menu animation (public-output constraint).
  check(
    "reduced-motion disables the menu animation",
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\[data-nav-mobile\]\[open\]\s*>\s*ul[^}]*animation:\s*none/.test(css),
  );

  // The rendered markup carries exactly the hooks the CSS targets, so the
  // animation actually attaches (and stays zero-JS).
  const html = render(withDropdown);
  check("markup emits vc-nav-dropdown + data-nav-mobile hooks the CSS targets", html.includes("vc-nav-dropdown") && html.includes("data-nav-mobile"));
  check("menu animation needs no script (zero-JS preserved)", !html.includes("<script"));
}

// --- back-compat: flat nav (no children) still works ---------------------
{
  const flat: NavWidgetProps = { title: "Brand", links: [{ label: "A", href: "/a" }, { label: "B", href: "/b" }] };
  const html = render(flat);
  check("flat nav: no dropdown details on top-level links", !html.includes("vc-nav-dropdown"));
  check("flat nav: still has the mobile drawer", html.includes("data-nav-mobile"));
  check("flat nav: links render", html.includes('href="/a"') && html.includes('href="/b"'));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} nav dropdown assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ nav dropdown / mega-menu assertions passed.");
