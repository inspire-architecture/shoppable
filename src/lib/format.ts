import type { Locale } from "@/i18n/locales";

export function formatPrice(
  amount: number,
  currency: "GBP" | "EUR",
  locale: Locale,
): string {
  const fractionDigits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : locale, {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}
