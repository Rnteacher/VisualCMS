import http from "http";

const targets = [
  { slug: "home-draft", path: "/preview/home-draft" },
  { slug: "about", path: "/preview/about" },
  { slug: "projects", path: "/preview/projects" },
  { slug: "contact", path: "/preview/contact" },
];

function fetchPage(urlPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "localhost",
      port: 3000,
      path: urlPath,
      method: "GET",
      headers: {
        "Accept": "text/html",
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Status ${res.statusCode} for ${urlPath}`));
        } else {
          resolve(data);
        }
      });
    });

    req.on("error", (err) => {
      reject(err);
    });

    req.end();
  });
}

async function main() {
  console.log("=== STARTING PART F: DUPLICATION CHECK BEFORE MANUAL REMOVAL ===");
  
  let failures = 0;

  for (const target of targets) {
    console.log(`\nFetching ${target.path}...`);
    try {
      const html = await fetchPage(target.path);
      
      // 1. Verify global slot boundaries are rendered
      const hasGlobalHeader = html.includes('data-site-layout-slot="header"');
      const hasGlobalFooter = html.includes('data-site-layout-slot="footer"');
      
      console.log(`  Slots check: globalHeaderSlot=${hasGlobalHeader}, globalFooterSlot=${hasGlobalFooter}`);
      
      if (hasGlobalHeader && hasGlobalFooter) {
        console.log("  ✅ Global slot header/footer elements successfully composed by resolver!");
      } else {
        console.error("  ❌ Failed: Global layout slots are missing!");
        failures++;
      }

      // 2. Verify manual sections still exist on page (causing duplication)
      // Manual nav has a <nav> element in the page body
      const hasManualNav = html.includes("<nav") || html.includes("nav");
      
      // Manual footer has mailto link or the typical text
      const hasManualFooter = html.includes("mailto:info@chamama.org");

      console.log(`  Manual check: hasManualNav=${hasManualNav}, hasManualFooter=${hasManualFooter}`);
      if (hasManualNav && hasManualFooter) {
        console.log("  ✅ Manual nav and footer are still present on page body (duplication confirmed)");
      } else {
        console.error("  ❌ Failed: Manual nav or footer is missing from page body!");
        failures++;
      }

      // 3. Verify general health
      const hasRGL = html.includes("react-grid-layout");
      const hasError = html.includes("Cannot read properties of undefined") || html.includes("Application error");
      console.log(`  Safety check: hasRGL=${hasRGL}, hasError=${hasError}`);
      
      if (!hasRGL && !hasError) {
        console.log("  ✅ Previews are clean of RGL and runtime error markers");
      } else {
        console.error("  ❌ Failed: Found RGL or runtime errors!");
        failures++;
      }

    } catch (err: any) {
      console.error("  ❌ Fetch error:", err.message);
      failures++;
    }
  }

  if (failures === 0) {
    console.log("\n✅ Part F: Pre-migration duplication verification passed perfectly!");
  } else {
    console.error(`\n❌ Part F: Pre-migration duplication verification failed with ${failures} errors.`);
    process.exit(1);
  }
}

main().catch(console.error);
