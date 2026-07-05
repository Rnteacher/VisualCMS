/** Assertions for registration-policy.ts. Run: npx tsx <thisfile> */
import {
  normalizeEmail, emailDomain, normalizeRegistrationPolicy, isRegistrationAllowed,
  DEFAULT_REGISTRATION_POLICY, type RegistrationPolicy,
} from "./registration-policy";

let failures = 0;
function check(label: string, cond: boolean): void {
  if (!cond) { failures += 1; console.error(`FAIL: ${label}`); }
}

const OWNER = "ronen@chamama.org";

// normalizeEmail
check("normalizeEmail lowercases + trims", normalizeEmail("  Ronen@Chamama.ORG ") === "ronen@chamama.org");
check("normalizeEmail rejects malformed", normalizeEmail("nope") === null && normalizeEmail("a@b") === null && normalizeEmail("") === null);
check("normalizeEmail rejects non-string", normalizeEmail(null) === null && normalizeEmail(42) === null);
check("emailDomain extracts domain", emailDomain("Foo@Bar.com") === "bar.com");
check("emailDomain null on malformed", emailDomain("foo") === null);

// normalizeRegistrationPolicy
check("default policy is allowlist/empty", DEFAULT_REGISTRATION_POLICY.mode === "allowlist" && DEFAULT_REGISTRATION_POLICY.emails.length === 0);
const np = normalizeRegistrationPolicy({ mode: "open", domains: ["@Chamama.org", "chamama.org", " ", "x.com"], emails: ["A@B.com", "bad", "A@B.com"] });
check("normalize coerces mode open", np.mode === "open");
check("normalize lowercases + strips @ + dedups domains", np.domains.includes("chamama.org") && np.domains.includes("x.com") && np.domains.length === 2);
check("normalize filters + dedups emails", np.emails.length === 1 && np.emails[0] === "a@b.com");
check("normalize junk -> allowlist default", normalizeRegistrationPolicy(null).mode === "allowlist" && normalizeRegistrationPolicy("x").domains.length === 0);
check("normalize unknown mode -> allowlist", normalizeRegistrationPolicy({ mode: "weird" }).mode === "allowlist");

// isRegistrationAllowed — owner always allowed
const allowlistEmpty: RegistrationPolicy = { mode: "allowlist", domains: [], emails: [] };
check("owner allowed even on empty allowlist", isRegistrationAllowed(allowlistEmpty, OWNER, { ownerEmail: OWNER }));
check("owner allowed case-insensitively", isRegistrationAllowed(allowlistEmpty, "Ronen@Chamama.ORG", { ownerEmail: OWNER }));
check("non-owner blocked by empty allowlist", !isRegistrationAllowed(allowlistEmpty, "x@y.com", { ownerEmail: OWNER }));

// open mode
const openAll: RegistrationPolicy = { mode: "open", domains: [], emails: [] };
check("open/no-domains allows anyone valid", isRegistrationAllowed(openAll, "anyone@example.com"));
check("open still rejects malformed email", !isRegistrationAllowed(openAll, "nope"));
const openDomain: RegistrationPolicy = { mode: "open", domains: ["chamama.org"], emails: [] };
check("open/domain allows matching domain", isRegistrationAllowed(openDomain, "teacher@chamama.org"));
check("open/domain rejects other domain", !isRegistrationAllowed(openDomain, "teacher@gmail.com"));
check("open/domain is case-insensitive", isRegistrationAllowed(openDomain, "Teacher@Chamama.Org"));

// allowlist mode
const allow: RegistrationPolicy = { mode: "allowlist", domains: [], emails: ["a@b.com", "c@d.com"] };
check("allowlist allows listed email", isRegistrationAllowed(allow, "A@B.com"));
check("allowlist rejects unlisted email", !isRegistrationAllowed(allow, "z@b.com"));
check("no ownerEmail supplied -> owner not auto-allowed", !isRegistrationAllowed(allow, OWNER));

if (failures > 0) { console.error(`\nregistration-policy.assertions: ${failures} FAILED`); process.exit(1); }
console.log("registration-policy.assertions: all passed");
