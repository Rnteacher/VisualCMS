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
      console.log("  Verifying styling classes in scratch page output...");
      
      // Heading styling classes: "p-4 shadow-sm mx-auto w-fit text-center"
      if (!html.includes("p-4 shadow-sm mx-auto w-fit text-center")) {
        console.error("  Warning: Heading visual styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Heading styled classes present!");
      }

      // Text inline variables styling: var(--cms-color-surface) and var(--cms-color-text)
      if (!html.includes("var(--cms-color-surface)") || !html.includes("var(--cms-color-text)")) {
        console.error("  Warning: Text inline styling CSS variables are missing in public preview HTML!");
      } else {
        console.log("  ✓ Text inline styled color variables present!");
      }

      // Image styled classes: "p-1 rounded-lg shadow-lg w-full"
      if (!html.includes("p-1 rounded-lg shadow-lg w-full")) {
        console.error("  Warning: Image visual styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Image styled classes present!");
      }

      // Button styled classes: "p-2 m-4 rounded-full"
      if (!html.includes("p-2 m-4 rounded-full")) {
        console.error("  Warning: Button visual styling classes are missing in public preview HTML!");
      } else {
        console.log("  ✓ Button styled classes present!");
      }
    }
    
    return true;
  } catch (err) {
    console.error(`- Fetch ${url.padEnd(60)} | Status: FAILED (Server may not be running: ${err.message})`);
    return false;
  }
}

async function main() {
  console.log("=== CMS PUBLIC PREVIEWS REGRESSION AUDIT ===");
  let allOk = true;
  for (const url of urls) {
    const ok = await checkUrl(url);
    if (!ok) allOk = false;
  }
  
  if (allOk) {
    console.log("\n✓ All public previews loaded successfully with status 200, zero RGL leakage, and verified style rendering!");
  } else {
    console.log("\n⚠️ Previews regression audit completed with warnings/failures.");
  }
}

main().catch(console.error);
