/**
 * email-notification — pure builder for the form-submission notification email
 * (Milestone 2.2 / F1). Produces a `{ to, from, subject, text }` payload; the
 * server module `email-send.ts` posts it to the provider (Resend) via `fetch`.
 *
 * Pure: no React, no Supabase, no `server-only`, no network, no inline Hebrew
 * (labels are passed in from `he.ts` by the caller).
 */

export type EmailNotificationLabels = {
  /** Subject prefix, e.g. "New form submission". */
  subject: string;
  /** "Submitter" line label. */
  submitter: string;
  /** Fallback when no name/email. */
  anonymous: string;
};

export type SubmissionNotificationInput = {
  to: string;
  from: string;
  pageTitle: string;
  submitterName: string | null;
  submitterEmail: string | null;
  data: Record<string, string>;
  labels: EmailNotificationLabels;
};

export type EmailPayload = {
  to: string;
  from: string;
  subject: string;
  text: string;
};

export type EmailConfig = { apiKey: string; to: string; from: string };

/**
 * Resolves the email config from an env-like object, or `null` when not fully
 * configured. Pure (takes env as an argument) so the gating is assertable;
 * `email-send.ts` calls it with `process.env`.
 */
export function resolveEmailConfig(
  env: Record<string, string | undefined>,
): EmailConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.FORMS_NOTIFY_TO?.trim();
  const from = env.FORMS_NOTIFY_FROM?.trim();
  return apiKey && to && from ? { apiKey, to, from } : null;
}

/**
 * A dynamic-recipient rule (F4): route a submission to `recipientEmail` when the
 * submitted value of `matchField` equals `matchValue`. An empty `matchField` is a
 * form-level catch-all default (overrides the global env recipient).
 */
export type NotifyRule = {
  matchField: string;
  matchValue: string;
  recipientEmail: string;
};

/**
 * Resolves the notification recipient for a submission (F4). A **field-specific**
 * rule (matchField set, value equal) wins; then a **catch-all** rule (empty
 * matchField); otherwise the global `defaultTo`. Pure — never throws.
 */
export function resolveNotifyRecipient(
  data: Record<string, string>,
  rules: readonly NotifyRule[] | undefined,
  defaultTo: string,
): string {
  if (Array.isArray(rules)) {
    for (const r of rules) {
      if (r.matchField && r.recipientEmail && data?.[r.matchField] === r.matchValue) {
        return r.recipientEmail;
      }
    }
    for (const r of rules) {
      if (!r.matchField && r.recipientEmail) return r.recipientEmail;
    }
  }
  return defaultTo;
}

/**
 * Loose, injection-safe sanity check for a recipient address: one `@`, a dot in
 * the domain, no whitespace/control chars. Not RFC-perfect — just enough to keep
 * obviously bad input out of the notify-rules table.
 */
export function isLikelyEmail(value: string): boolean {
  const v = value.trim();
  if (v.length < 3 || v.length > 254) return false;
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v);
}

/** Builds the plain-text notification payload for one submission. Pure. */
export function buildSubmissionNotificationEmail(
  input: SubmissionNotificationInput,
): EmailPayload {
  const { labels } = input;
  const who = input.submitterName || input.submitterEmail || labels.anonymous;
  const fieldLines = Object.entries(input.data ?? {})
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");

  const text = `${labels.submitter}: ${who}\n\n${fieldLines}`;

  return {
    to: input.to,
    from: input.from,
    subject: input.pageTitle ? `${labels.subject}: ${input.pageTitle}` : labels.subject,
    text,
  };
}
