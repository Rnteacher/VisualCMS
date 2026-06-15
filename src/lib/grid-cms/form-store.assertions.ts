/**
 * form-store.assertions — Phase F4 (first-party submission rendering + lookup)
 *
 * Run: npx tsx src/lib/grid-cms/form-store.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormWidget } from "./renderer/widgets/FormWidget";
import { findFormWidgetProps } from "./form-utils";
import type { FormWidgetProps, GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form first-party store (F4) rendering + lookup assertions");

const props: FormWidgetProps = {
  store: true,
  action: "https://author.example/post",
  fields: [
    { id: "a", type: "text", label: "Name", name: "name", required: true },
    { id: "b", type: "email", label: "Email", name: "email", required: true },
  ],
};

function render(p: FormWidgetProps, pageId?: string, widgetId?: string): string {
  return renderToStaticMarkup(createElement(FormWidget, { props: p, pageId, widgetId }));
}

// --- store + page/widget context → first-party endpoint --------------------
{
  const html = render(props, "page-123", "w-9");
  check("store form posts to the submit endpoint", html.includes('action="/api/forms/submit"'));
  check("store form uses POST", html.includes('method="post"'));
  check("store form stamps page_id", html.includes('name="page_id"') && html.includes('value="page-123"'));
  check("store form stamps widget_id", html.includes('name="widget_id"') && html.includes('value="w-9"'));
  check("store form does NOT keep the author action", !html.includes("author.example"));
}

// --- store but NO render context (editor/preview) → keeps own action -------
{
  const html = render(props);
  check("without page/widget context, keeps the author action", html.includes('action="https://author.example/post"'));
  check("without context, emits no page_id stamp", !html.includes('name="page_id"'));
}

// --- store off → plain form -------------------------------------------------
{
  const html = render({ ...props, store: false }, "page-123", "w-9");
  check("store off → keeps author action even with context", html.includes('action="https://author.example/post"'));
  check("store off → no endpoint", !html.includes("/api/forms/submit"));
}

// --- netlify is suppressed when storing first-party ------------------------
{
  const html = render({ ...props, netlify: true }, "page-123", "w-9");
  check("first-party store suppresses Netlify wiring", !html.includes("data-netlify"));
}

// --- findFormWidgetProps ----------------------------------------------------
{
  const sections: GridSection[] = [
    {
      id: "s1",
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      widgets: [
        { id: "t1", type: "text", props: { text: "hi" } },
        { id: "f1", type: "form", props },
      ],
      layouts: { desktop: [] },
    },
  ];
  check("finds the form widget by id", findFormWidgetProps(sections, "f1") === props);
  check("returns null for a non-form widget id", findFormWidgetProps(sections, "t1") === null);
  check("returns null for a missing id", findFormWidgetProps(sections, "nope") === null);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} form store assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form first-party store (F4) assertions passed.");
