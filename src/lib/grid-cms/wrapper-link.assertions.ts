/**
 * wrapper-link.assertions — Phase W1 (advanced.wrapperLink)
 *
 * Run: npx tsx src/lib/grid-cms/wrapper-link.assertions.ts
 */

import {
  WRAPPER_LINK_ELIGIBLE_TYPES,
  getWrapperLinkAttributes,
  isWrapperLinkEligible,
  normalizeWrapperLink,
  sanitizeHref,
} from "./wrapper-link";
import { normalizeDesignAdvanced, validateDesignAdvanced } from "./design-style";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("wrapper-link assertions");

// --- sanitizeHref: accepts ----------------------------------------------
for (const ok of [
  "https://example.com/x",
  "http://example.com",
  "/about",
  "/p/slug?q=1",
  "#section",
  "mailto:a@b.com",
  "tel:+972500000000",
]) {
  check(`accepts ${ok}`, sanitizeHref(ok) === ok);
}
check("trims surrounding whitespace", sanitizeHref("  /about  ") === "/about");

// --- sanitizeHref: rejects ----------------------------------------------
for (const bad of [
  "javascript:alert(1)",
  "data:text/html,x",
  "//evil.com",
  "\\\\server\\share",
  "vbscript:x",
  "ftp://x",
  "",
  "   ",
]) {
  check(`rejects ${JSON.stringify(bad)}`, sanitizeHref(bad) === null);
}
check("rejects non-strings", sanitizeHref(42) === null && sanitizeHref(undefined) === null);
check("rejects a control char in the href", sanitizeHref("https://x.com/a") === null);
check("rejects an over-long href", sanitizeHref("https://x.com/" + "a".repeat(3000)) === null);

// --- eligibility ---------------------------------------------------------
check("image/heading/frame are eligible", isWrapperLinkEligible("image") && isWrapperLinkEligible("heading") && isWrapperLinkEligible("frame"));
check("button/nav/tabs are NOT eligible (avoid nested anchors)", !isWrapperLinkEligible("button") && !isWrapperLinkEligible("nav") && !isWrapperLinkEligible("tabs"));
check("componentInstance NOT eligible", !isWrapperLinkEligible("componentInstance"));
check("eligible set is non-empty", WRAPPER_LINK_ELIGIBLE_TYPES.length > 0);

// --- normalizeWrapperLink ------------------------------------------------
check("normalize keeps a safe href", normalizeWrapperLink({ href: "/x" })?.href === "/x");
check("normalize drops newTab when false", normalizeWrapperLink({ href: "/x", newTab: false })?.newTab === undefined);
check("normalize keeps newTab when true", normalizeWrapperLink({ href: "/x", newTab: true })?.newTab === true);
check("normalize drops an unsafe href", normalizeWrapperLink({ href: "javascript:x" }) === undefined);
check("normalize drops a non-object / missing href", normalizeWrapperLink(null) === undefined && normalizeWrapperLink({}) === undefined);

// --- getWrapperLinkAttributes -------------------------------------------
check("attrs: href only by default", (() => {
  const a = getWrapperLinkAttributes({ href: "/x" });
  return a?.href === "/x" && a.target === undefined && a.rel === undefined;
})());
check("attrs: new tab adds target + safe rel", (() => {
  const a = getWrapperLinkAttributes({ href: "/x", newTab: true });
  return a?.target === "_blank" && a.rel === "noopener noreferrer";
})());
check("attrs: undefined link → null", getWrapperLinkAttributes(undefined) === null);
check("attrs: re-sanitizes (defence in depth)", getWrapperLinkAttributes({ href: "javascript:x" }) === null);

// --- DesignAdvanced integration -----------------------------------------
check("normalizeDesignAdvanced keeps a valid wrapperLink", (() => {
  const a = normalizeDesignAdvanced({ wrapperLink: { href: "https://x.com", newTab: true } });
  return a?.wrapperLink?.href === "https://x.com" && a.wrapperLink.newTab === true;
})());
check("normalizeDesignAdvanced drops an unsafe wrapperLink", (() => {
  const a = normalizeDesignAdvanced({ wrapperLink: { href: "javascript:x" } });
  return a === undefined || a.wrapperLink === undefined;
})());
check("validateDesignAdvanced accepts a valid wrapperLink", validateDesignAdvanced({ wrapperLink: { href: "/x" } }).ok);
check("validateDesignAdvanced rejects an unsafe wrapperLink href", !validateDesignAdvanced({ wrapperLink: { href: "javascript:x" } }).ok);
check("validateDesignAdvanced rejects an unknown wrapperLink key", !validateDesignAdvanced({ wrapperLink: { href: "/x", target: "_blank" } }).ok);
check("validateDesignAdvanced rejects a non-boolean newTab", !validateDesignAdvanced({ wrapperLink: { href: "/x", newTab: "yes" } }).ok);

if (failures > 0) {
  console.error(`\n✗ ${failures} wrapper-link assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ wrapper-link assertions passed.");
