/**
 * Package-free assertions for linked component tile preview variants.
 *
 * Run with:
 *   npx tsx src/components/admin/pages/visual-editor/linked-components/linked-component-preview.assertions.ts
 */

import { getLinkedComponentPreviewVariant } from "./linked-component-preview";

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ok  ${label}`);
    passed++;
  } else {
    console.error(`  fail  ${label}`);
    failed++;
  }
}

console.log("\nlinked component preview variant");

{
  const variant = getLinkedComponentPreviewVariant([]);
  assert("empty metadata uses generic heading fallback", variant.heading === "generic");
  assert("empty metadata uses generic block fallback", variant.block === "generic");
  assert("empty metadata does not require button metadata", variant.showButtonPill === false);
}

{
  const variant = getLinkedComponentPreviewVariant(undefined);
  assert("missing metadata uses generic heading fallback", variant.heading === "generic");
  assert("missing metadata uses generic block fallback", variant.block === "generic");
}

{
  const variant = getLinkedComponentPreviewVariant(["hero", "text", "button"]);
  assert("hero metadata selects hero heading", variant.heading === "hero");
  assert("button metadata selects pill", variant.showButtonPill);
}

{
  const variant = getLinkedComponentPreviewVariant(["heading", "cards"]);
  assert("heading metadata selects heading bar", variant.heading === "heading");
  assert("cards metadata selects card block", variant.block === "cards");
}

{
  const variant = getLinkedComponentPreviewVariant(["image", "richText"]);
  assert("image metadata selects image block", variant.block === "image");
}

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
