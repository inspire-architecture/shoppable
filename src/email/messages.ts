import { formatMoney } from "@/budget/money";
import type { Currency } from "@/designs/types";
import { localeTags, type Locale } from "@/i18n/locales";
import type { Email } from "./mailer";

// The two transactional emails, in plain HTML and text. No images, no
// tracking, no marketing. Every value is escaped before it reaches the HTML.

type Message = Omit<Email, "to">;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(locale: Locale, amountMinor: number, currency: Currency): string {
  return formatMoney({ minor: amountMinor, currency }, localeTags[locale]);
}

function build(subject: string, paragraphs: string[], link?: { href: string; label: string }): Message {
  const html = [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    ...(link ? [`<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`] : []),
  ].join("\n");
  const text = [...paragraphs, ...(link ? [`${link.label}: ${link.href}`] : [])].join("\n\n");
  return { subject, html, text };
}

const ORDER_COPY = {
  en: {
    subject: (name: string) => `Your ${name} is ready`,
    paid: (name: string, amount: string) => `Thank you. We received your payment of ${amount} for ${name}.`,
    ready: "Your designs are unlocked and your project is ready.",
    withdrawal: "You agreed that your package starts at once, so the 14-day right to cancel no longer applies.",
    link: "Open your project",
  },
  de: {
    subject: (name: string) => `Ihr ${name} ist bereit`,
    paid: (name: string, amount: string) => `Vielen Dank. Wir haben Ihre Zahlung von ${amount} für ${name} erhalten.`,
    ready: "Ihre Entwürfe sind freigeschaltet und Ihr Projekt ist bereit.",
    withdrawal:
      "Sie haben zugestimmt, dass Ihr Paket sofort beginnt. Ihr Widerrufsrecht von 14 Tagen gilt daher nicht mehr.",
    link: "Projekt öffnen",
  },
} as const;

export function orderReadyEmail(
  locale: Locale,
  order: { packageName: string; amountMinor: number; currency: Currency; projectUrl: string },
): Message {
  const copy = ORDER_COPY[locale];
  const amount = money(locale, order.amountMinor, order.currency);
  return build(
    copy.subject(order.packageName),
    [copy.paid(order.packageName, amount), copy.ready, copy.withdrawal],
    { href: order.projectUrl, label: copy.link },
  );
}

const REFUND_COPY = {
  en: {
    subject: (amount: string) => `Your refund of ${amount} is on its way`,
    sent: (amount: string) => `We have refunded ${amount}. Your bank may take a few days to show it.`,
    full: "The package is no longer active, and its designs are no longer unlocked.",
    partial: "The unused designs of your package are no longer available. The designs you already made stay unlocked.",
  },
  de: {
    subject: (amount: string) => `Ihre Erstattung von ${amount} ist unterwegs`,
    sent: (amount: string) => `Wir haben ${amount} erstattet. Bis Ihre Bank sie anzeigt, kann es einige Tage dauern.`,
    full: "Das Paket ist nicht mehr aktiv, und seine Entwürfe sind nicht mehr freigeschaltet.",
    partial:
      "Die noch nicht genutzten Entwürfe Ihres Pakets stehen nicht mehr zur Verfügung. Bereits erstellte Entwürfe bleiben freigeschaltet.",
  },
} as const;

export function refundEmail(
  locale: Locale,
  refund: { amountMinor: number; currency: Currency; fullRefund: boolean },
): Message {
  const copy = REFUND_COPY[locale];
  const amount = money(locale, refund.amountMinor, refund.currency);
  return build(copy.subject(amount), [copy.sent(amount), refund.fullRefund ? copy.full : copy.partial]);
}
