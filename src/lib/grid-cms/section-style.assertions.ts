import {
  getSectionPaddingXClass,
  normalizeSectionAnchorId,
} from "./section-style";

function assertEqual<T>(label: string, actual: T, expected: T): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(
      `FAIL [${label}]: expected ${expectedJson}, got ${actualJson}`,
    );
  }
}

// ============================================================================
// paddingX Assertion Suite
// ============================================================================

console.log("Running paddingX assertions...");

// 1. Valid paddingX values resolve to correct Tailwind padding classes.
assertEqual("paddingX / 'none'", getSectionPaddingXClass("none"), "px-0");
assertEqual("paddingX / 'sm'", getSectionPaddingXClass("sm"), "px-4");
assertEqual("paddingX / 'md'", getSectionPaddingXClass("md"), "px-6");
assertEqual("paddingX / 'lg'", getSectionPaddingXClass("lg"), "px-8");
assertEqual("paddingX / 'xl'", getSectionPaddingXClass("xl"), "px-12");

// 2. Absent (undefined/null) paddingX safely falls back to standard px-4 sm:px-6 lg:px-8.
assertEqual("paddingX / undefined", getSectionPaddingXClass(undefined), "px-4 sm:px-6 lg:px-8");
assertEqual("paddingX / null (casted)", getSectionPaddingXClass(null as any), "px-4 sm:px-6 lg:px-8");

// 3. Falsy/invalid paddingX safely falls back to default.
assertEqual("paddingX / invalid value", getSectionPaddingXClass("invalid" as any), "px-4 sm:px-6 lg:px-8");


// ============================================================================
// anchorId Assertion Suite (Focused Verify)
// ============================================================================

console.log("Running anchorId assertions...");

assertEqual("anchorId / valid simple", normalizeSectionAnchorId("manifesto"), "manifesto");
assertEqual("anchorId / leading hash", normalizeSectionAnchorId("#contact"), "contact");
assertEqual("anchorId / uppercase + spaces", normalizeSectionAnchorId(" My  Section "), "my-section");
assertEqual("anchorId / special characters defanged", normalizeSectionAnchorId("javascript:alert(1)"), "javascriptalert1");
assertEqual("anchorId / non-ASCII stripped", normalizeSectionAnchorId("\u05de\u05e0\u05d9\u05e4\u05e1\u05d8"), undefined);
assertEqual("anchorId / empty", normalizeSectionAnchorId(""), undefined);

console.log("✓ Section style assertions passed successfully.");
