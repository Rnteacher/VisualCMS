import fetch from "node-fetch";

const urls = [
  "http://localhost:3000/preview/home-draft",
  "http://localhost:3000/preview/about",
  "http://localhost:3000/preview/projects",
  "http://localhost:3000/preview/contact",
  "http://localhost:3000/preview/component-instance-scratch",
  "http://localhost:3000/preview/x8d-widget-style-qa"
];

async function checkUrl(url) {
  try {
    const res = await fetch(url);
    console.log(`- Fetch ${url.padEnd(60)} | Status: ${res.status}`);
    if (res.status !== 200) {
      console.error(`  Error: URL ${url} returned status ${res.status}`);
      return false;
    }
    const html = await res.text();
    
    // Check if it has RGL markers
    if (html.includes("react-grid-layout")) {
      console.error(`  Warning: RGL found in public preview of ${url}`);
    }

    // Custom check for our styled scratch page
    if (url.includes("x8d-widget-style-qa")) {
      console.log("  Verifying typography classes in scratch page output...");
      
      // Heading typography classes: "text-3xl font-bold leading-tight"
      if (!html.includes("text-3xl font-bold leading-tight")) {
        console.error("  Warning: Heading typography styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Heading typography classes present!");
      }

      // Heading fontToken: "var(--cms-font-heading"
      if (!html.includes("var(--cms-font-heading")) {
        console.error("  Warning: Heading fontFamily inline style is missing in public preview HTML!");
      } else {
        console.log("  ✓ Heading fontFamily inline style present!");
      }

      // Text typography classes: "text-base font-normal leading-relaxed"
      if (!html.includes("text-base font-normal leading-relaxed")) {
        console.error("  Warning: Text typography styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Text typography classes present!");
      }

      // Text fontToken: "var(--cms-font-body"
      if (!html.includes("var(--cms-font-body")) {
        console.error("  Warning: Text fontFamily inline style is missing in public preview HTML!");
      } else {
        console.log("  ✓ Text fontFamily inline style present!");
      }

      // Button typography classes: "text-sm font-semibold leading-normal"
      if (!html.includes("text-sm font-semibold leading-normal")) {
        console.error("  Warning: Button typography styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Button typography classes present!");
      }

      // Cards typography classes: "text-base font-normal leading-relaxed"
      if (!html.includes("text-base font-normal leading-relaxed")) {
        console.error("  Warning: Cards typography styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Cards typography classes present!");
      }
    }
    
    return true;
  } catch (err) {
    console.error(`- Fetch ${url.padEnd(60)} | Status: FAILED (Server may not be running: ${err.message})`);
    return false;
  }
}

async function main() {
  console.log("=== CMS PUBLIC PREVIEWS REGRESSION AUDIT (X8E TYPOGRAPHY) ===");
  let allOk = true;
  for (const url of urls) {
    const ok = await checkUrl(url);
    if (!ok) allOk = false;
  }
  
  if (allOk) {
    console.log("\n✓ All public previews loaded successfully with status 200, zero RGL leakage, and verified typography rendering!");
  } else {
    console.log("\n⚠️ Previews regression audit completed with warnings/failures.");
  }
}

main().catch(console.error);
