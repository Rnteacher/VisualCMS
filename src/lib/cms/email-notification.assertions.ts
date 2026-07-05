/**
 * email-notification.assertions — Milestone 2.2 / F1 (submission email)
 *
 * Covers the PURE payload builder + env-config resolver. The actual Resend `fetch`
 * (`email-send.ts`) is server-only + owner-gated (needs a real API key) and is
 * build-verified; its skip-when-unconfigured branch delegates to the resolver
 * tested here.
 *
 * Run: npx tsx src/lib/cms/email-notification.assertions.ts
 */

import {
  buildSubmissionNotificationEmail,
  resolveEmailConfig,
  resolveNotifyRecipient,
  isLikelyEmail,
  type EmailNotificationLabels,
  type NotifyRule,
} from "./email-notification";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("email-notification (M2.2) assertions");

const LABELS: EmailNotificationLabels = { subject: "New submission", submitter: "From", anonymous: "Anonymous" };

// --- buildSubmissionNotificationEmail --------------------------------------
{
  const p = buildSubmissionNotificationEmail({
    to: "owner@x.co",
    from: "forms@site.co",
    pageTitle: "Contact",
    submitterName: "Dana",
    submitterEmail: "d@x.co",
    data: { name: "Dana", message: "Hi" },
    labels: LABELS,
  });
  check("to/from carried through", p.to === "owner@x.co" && p.from === "forms@site.co");
  check("subject = label + page title", p.subject === "New submission: Contact");
  check("text leads with the submitter", p.text.startsWith("From: Dana"));
  check("text lists each field: value", p.text.includes("name: Dana") && p.text.includes("message: Hi"));
}
{
  const p = buildSubmissionNotificationEmail({
    to: "o@x.co", from: "f@x.co", pageTitle: "", submitterName: null, submitterEmail: null, data: {}, labels: LABELS,
  });
  check("anonymous fallback when no name/email", p.text.startsWith("From: Anonymous"));
  check("subject falls back to the bare label when no page title", p.subject === "New submission");
}

// --- resolveEmailConfig (env gating) ---------------------------------------
check("all three env present → config", (() => {
  const c = resolveEmailConfig({ RESEND_API_KEY: "k", FORMS_NOTIFY_TO: "o@x.co", FORMS_NOTIFY_FROM: "f@x.co" });
  return !!c && c.apiKey === "k" && c.to === "o@x.co" && c.from === "f@x.co";
})());
check("any missing → null (no-op)", (() => {
  return (
    resolveEmailConfig({ RESEND_API_KEY: "k", FORMS_NOTIFY_TO: "o@x.co" }) === null &&
    resolveEmailConfig({ FORMS_NOTIFY_TO: "o@x.co", FORMS_NOTIFY_FROM: "f@x.co" }) === null &&
    resolveEmailConfig({}) === null
  );
})());
check("whitespace-only env treated as unset", resolveEmailConfig({ RESEND_API_KEY: "  ", FORMS_NOTIFY_TO: "o@x.co", FORMS_NOTIFY_FROM: "f@x.co" }) === null);
check("values are trimmed", resolveEmailConfig({ RESEND_API_KEY: " k ", FORMS_NOTIFY_TO: " o@x.co ", FORMS_NOTIFY_FROM: " f@x.co " })?.to === "o@x.co");

// --- resolveNotifyRecipient (F4 dynamic recipients) ------------------------
const DEFAULT_TO = "owner@x.co";
const rules: NotifyRule[] = [
  { matchField: "department", matchValue: "sales", recipientEmail: "sales@x.co" },
  { matchField: "department", matchValue: "support", recipientEmail: "support@x.co" },
  { matchField: "", matchValue: "", recipientEmail: "catchall@x.co" },
];
check("field-specific rule wins", resolveNotifyRecipient({ department: "sales" }, rules, DEFAULT_TO) === "sales@x.co");
check("a different value picks the other rule", resolveNotifyRecipient({ department: "support" }, rules, DEFAULT_TO) === "support@x.co");
check("no field match → catch-all rule", resolveNotifyRecipient({ department: "other" }, rules, DEFAULT_TO) === "catchall@x.co");
check("no rules → global default", resolveNotifyRecipient({ department: "sales" }, [], DEFAULT_TO) === DEFAULT_TO && resolveNotifyRecipient({}, undefined, DEFAULT_TO) === DEFAULT_TO);
check("field-specific beats catch-all", resolveNotifyRecipient({ department: "sales" }, rules, DEFAULT_TO) === "sales@x.co");
check("no catch-all + no match → default", resolveNotifyRecipient({ department: "x" }, [rules[0]], DEFAULT_TO) === DEFAULT_TO);
check("a rule with an empty recipient is ignored", resolveNotifyRecipient({ department: "sales" }, [{ matchField: "department", matchValue: "sales", recipientEmail: "" }], DEFAULT_TO) === DEFAULT_TO);

// --- isLikelyEmail (notify-rules recipient guard) --------------------------
check("accepts a normal address", isLikelyEmail("sales@example.co"));
check("accepts a sub-domain address", isLikelyEmail("a.b@mail.example.com"));
check("trims surrounding whitespace", isLikelyEmail("  ok@x.io  "));
check("rejects a missing @", !isLikelyEmail("nope.example.com"));
check("rejects a missing domain dot", !isLikelyEmail("a@localhost"));
check("rejects internal whitespace", !isLikelyEmail("a b@x.io"));
check("rejects empty / too short", !isLikelyEmail("") && !isLikelyEmail("a@"));
check("rejects a trailing dot", !isLikelyEmail("a@x."));

if (failures > 0) {
  console.error(`\n✗ ${failures} email-notification assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ email-notification (M2.2) assertions passed.");
