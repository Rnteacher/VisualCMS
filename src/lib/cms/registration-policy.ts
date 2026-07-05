/**
 * registration-policy.ts — pure evaluator for the owner-controlled registration
 * gate (M7 / RBAC). Sign-in is Google OAuth; this decides whether a given email
 * is ALLOWED to register (i.e. get an account + role) on first login.
 *
 * Two modes the owner chooses between:
 *  - "open"      — anyone may register, OPTIONALLY restricted to one or more
 *                  allowed email domains (empty domains ⇒ truly open to all).
 *  - "allowlist" — only emails on an explicit list may register.
 *
 * The owner email is always allowed (bootstrap, can never be locked out).
 * Pure: no DB, no I/O. Persistence + the settings UI live elsewhere.
 */

export type RegistrationMode = "open" | "allowlist";

export type RegistrationPolicy = {
  mode: RegistrationMode;
  /** Allowed email domains for "open" mode (lowercase, no "@"). Empty ⇒ no restriction. */
  domains: string[];
  /** Allowed emails for "allowlist" mode (lowercase). */
  emails: string[];
};

/** Safe default: allowlist (nothing auto-allowed) until the owner opens it up. */
export const DEFAULT_REGISTRATION_POLICY: RegistrationPolicy = {
  mode: "allowlist",
  domains: [],
  emails: [],
};

/** Lowercase + trim an email; returns null when it isn't a plausible address. */
export function normalizeEmail(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const e = email.trim().toLowerCase();
  // Minimal shape check: something@something.tld with no spaces.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
  return e;
}

/** The domain part of an email (lowercase), or null when malformed. */
export function emailDomain(email: unknown): string | null {
  const e = normalizeEmail(email);
  if (!e) return null;
  const at = e.lastIndexOf("@");
  return at === -1 ? null : e.slice(at + 1);
}

/** Normalise a raw domain token (strip a leading "@", lowercase, trim). */
function normalizeDomain(domain: unknown): string | null {
  if (typeof domain !== "string") return null;
  const d = domain.trim().toLowerCase().replace(/^@/, "");
  return d ? d : null;
}

/** Coerce arbitrary stored JSON into a valid policy (defaults applied, deduped). */
export function normalizeRegistrationPolicy(raw: unknown): RegistrationPolicy {
  const obj = (raw ?? {}) as Partial<Record<keyof RegistrationPolicy, unknown>>;
  const mode: RegistrationMode = obj.mode === "open" ? "open" : "allowlist";
  const domains = Array.isArray(obj.domains)
    ? Array.from(new Set(obj.domains.map(normalizeDomain).filter((d): d is string => d !== null)))
    : [];
  const emails = Array.isArray(obj.emails)
    ? Array.from(new Set(obj.emails.map(normalizeEmail).filter((e): e is string => e !== null)))
    : [];
  return { mode, domains, emails };
}

/**
 * Whether `email` may register under `policy`. The `ownerEmail` (when supplied)
 * is always allowed so the owner can never be locked out.
 */
export function isRegistrationAllowed(
  policy: RegistrationPolicy,
  email: unknown,
  opts?: { ownerEmail?: string | null },
): boolean {
  const e = normalizeEmail(email);
  if (!e) return false;

  const owner = normalizeEmail(opts?.ownerEmail);
  if (owner && e === owner) return true;

  if (policy.mode === "open") {
    if (policy.domains.length === 0) return true; // open to everyone
    const domain = emailDomain(e);
    return domain !== null && policy.domains.includes(domain);
  }

  // allowlist
  return policy.emails.includes(e);
}
