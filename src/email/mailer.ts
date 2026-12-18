// Transactional email. Resend is called with one POST over fetch; there is
// no SDK. Without RESEND_API_KEY and EMAIL_FROM the mailer sends nothing.
// A failed send throws a fixed message; callers log it and carry on, since
// an email never blocks or undoes a change to an order.

export type Email = { to: string; subject: string; html: string; text: string };

export interface Mailer {
  send(email: Email): Promise<void>;
}

type Env = Record<string, string | undefined>;

const RESEND_URL = "https://api.resend.com/emails";
/** A send that takes longer is abandoned, so a hung Resend cannot hold up the webhook. */
const SEND_TIMEOUT_MS = 5000;
let warnedNotConfigured = false;

export function getMailer(env: Env = process.env, fetchFn: typeof fetch = fetch): Mailer {
  const key = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!key || !from) {
    return {
      async send() {
        if (!warnedNotConfigured) {
          warnedNotConfigured = true;
          console.warn("[email] not configured");
        }
      },
    };
  }
  return {
    async send(email) {
      const response = await fetchFn(RESEND_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error("The email could not be sent.");
      }
    },
  };
}

export function memoryMailer(): Mailer & { sent: Email[] } {
  const sent: Email[] = [];
  return {
    sent,
    async send(email) {
      sent.push(email);
    },
  };
}
