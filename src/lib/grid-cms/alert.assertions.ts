/**
 * alert.assertions — Phase W2 (alert / callout widget)
 *
 * Run: npx tsx src/lib/grid-cms/alert.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AlertWidget } from "./renderer/widgets/AlertWidget";
import {
  ALERT_VARIANTS,
  DEFAULT_ALERT_VARIANT,
  getAlertClassName,
  getAlertRole,
  normalizeAlertProps,
  normalizeAlertVariant,
  setAlertOptions,
  type AlertWidgetProps,
} from "./alert-utils";
import { widgetRegistry } from "./widgets";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("alert / callout assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: AlertWidgetProps): string {
  return renderToStaticMarkup(createElement(AlertWidget, { props }));
}

// --- model ---------------------------------------------------------------
check("ALERT_VARIANTS has 4 values", ALERT_VARIANTS.length === 4);
check("default variant is info", DEFAULT_ALERT_VARIANT === "info");
check("normalizeAlertVariant coerces unknown → info", normalizeAlertVariant("nope") === "info" && normalizeAlertVariant(undefined) === "info");
check("normalizeAlertVariant keeps valid", normalizeAlertVariant("warning") === "warning" && normalizeAlertVariant("error") === "error");
check("getAlertClassName composes variant", getAlertClassName("success") === "vc-alert vc-alert-success");
check("getAlertRole: warning/error → alert, info/success → status", getAlertRole("warning") === "alert" && getAlertRole("error") === "alert" && getAlertRole("info") === "status" && getAlertRole("success") === "status");
check("setAlertOptions returns a new object (immutable)", (() => {
  const a: AlertWidgetProps = { variant: "info", text: "x" };
  const b = setAlertOptions(a, { variant: "error" });
  return b !== a && b.variant === "error" && b.text === "x" && a.variant === "info";
})());

// --- normalize -----------------------------------------------------------
check("normalizeAlertProps defaults variant=info, showIcon=true", (() => {
  const n = normalizeAlertProps({});
  return n.variant === "info" && n.showIcon === true;
})());
check("normalizeAlertProps trims + drops empty title/text", (() => {
  const n = normalizeAlertProps({ variant: "warning", title: "  ", text: " hi " });
  return n.title === undefined && n.text === "hi" && n.variant === "warning";
})());
check("normalizeAlertProps respects showIcon=false", normalizeAlertProps({ showIcon: false }).showIcon === false);
check("normalizeAlertProps coerces bad variant", normalizeAlertProps({ variant: "zzz" as never }).variant === "info");

// --- registry ------------------------------------------------------------
check("alert is registered", Boolean((widgetRegistry as Record<string, unknown>).alert));
check("alert default props variant=info", (widgetRegistry.alert.defaultProps as AlertWidgetProps).variant === "info");
check("alert is a leaf (canHaveBackground false, not a container)", widgetRegistry.alert.capabilities.canHaveBackground === false);

// --- render --------------------------------------------------------------
{
  const html = render({ variant: "warning", title: "Heads up", text: "Be careful" });
  check("renders the variant skin class", html.includes("vc-alert-warning"));
  check("renders title + text", html.includes("Heads up") && html.includes("Be careful"));
  check("warning carries role=alert", html.includes('role="alert"'));
  check("shows the leading icon svg by default", html.includes("vc-alert-icon") && html.includes("<svg"));
  check("is RTL", html.includes('dir="rtl"'));
  check("renders no <script> (pure HTML/CSS)", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}
{
  const noIcon = render({ variant: "info", text: "x", showIcon: false });
  check("showIcon=false omits the icon", !noIcon.includes("vc-alert-icon"));
  check("info carries role=status", noIcon.includes('role="status"'));
}
{
  const bare = render({});
  check("empty alert still renders the box with default info skin", bare.includes("vc-alert-info"));
}

// --- CSS -----------------------------------------------------------------
check("globals.css defines all four variant skins", (() => {
  const css = readFileSync("src/app/globals.css", "utf8");
  return ["info", "success", "warning", "error"].every((v) => css.includes(`.vc-alert-${v}`));
})());

if (failures > 0) {
  console.error(`\n✗ ${failures} alert assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ alert / callout assertions passed.");
