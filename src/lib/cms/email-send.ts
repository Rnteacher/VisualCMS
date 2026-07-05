/**
 * email-send — sends the form-notification email via the Resend HTTP API
 * (Milestone 2.2 / F1). **No package** — a plain `fetch` to Resend. Fully
 * env-gated: with the env unset it is a graceful no-op (the form still works).
 *
 * Resend is the plan's recommended provider (D-gate). Configure via env:
 *   - RESEND_API_KEY   — the Resend API key
 *   - FORMS_NOTIFY_TO  — notification recipient (the site owner)
 *   - FORMS_NOTIFY_FROM— verified sender (a Resend-verified domain address)
 *
 * Server-only (reads secrets); never import from a client component.
 */

import "server-only";
import { resolveEmailConfig, type EmailConfig, type EmailPayload } from "./email-notification";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** Reads the email env, or `null` when not fully configured. */
export function getEmailConfig(): EmailConfig | null {
  return resolveEmailConfig(process.env);
}

/** True when notifications are enabled (all env present). */
export function isEmailConfigured(): boolean {
  return getEmailConfig() !== null;
}

export type SendResult =
  | { ok: true; skipped?: boolean }
  | { ok: false; error: string };

/**
 * Posts the payload to Resend. **Best-effort** — returns `{ ok: true, skipped }`
 * when unconfigured (no network), and never throws (caller treats failure as a
 * non-fatal warning so a notification problem can't lose a submission).
 */
export async function sendEmail(payload: EmailPayload): Promise<SendResult> {
  const config = getEmailConfig();
  if (!config) return { ok: true, skipped: true };

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: payload.from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
      }),
    });
    if (!res.ok) return { ok: false, error: `resend_status_${res.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "network_error" };
  }
}
