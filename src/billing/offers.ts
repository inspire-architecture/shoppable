import type { Currency, Market } from "@/designs/types";
import type { Locale } from "@/i18n/locales";
import { needsLiveCatalogue, PACKAGE_CODES, PACKAGES, type PackageCode, type PackageRights } from "./packages";

// Which packages are on sale in a market, and at what price. A package is on
// sale when the admin has set an active price in the market's currency;
// SMART and COMPLETE also need the market's live catalogue. Nothing is priced
// that the admin did not price.

export type PackagePrice = {
  packageCode: PackageCode;
  currency: Currency;
  /** Including tax, in minor units. */
  amountMinor: number;
  active: boolean;
  updatedAt: string;
  updatedBy: string | null;
};

export type Offer = { code: PackageCode; rights: PackageRights; amountMinor: number; currency: Currency };

export const MIN_AMOUNT_MINOR = 50;
export const MAX_AMOUNT_MINOR = 100_000;

export function currencyOf(market: Market): Currency {
  return market === "DE" ? "EUR" : "GBP";
}

/** The market a page in this language starts with: English → United Kingdom, German → Germany. */
export function defaultMarket(locale: Locale): Market {
  return locale === "de" ? "DE" : "GB";
}

export function isValidAmountMinor(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= MIN_AMOUNT_MINOR && (value as number) <= MAX_AMOUNT_MINOR;
}

/** The packages on sale in `market`, in the order basic, smart, complete. */
export function offersFor(market: Market, prices: PackagePrice[], live: ReadonlySet<Market>): Offer[] {
  const currency = currencyOf(market);
  const offers: Offer[] = [];
  for (const code of PACKAGE_CODES) {
    const price = prices.find((p) => p.packageCode === code && p.currency === currency && p.active);
    if (price === undefined || !isValidAmountMinor(price.amountMinor)) continue;
    if (needsLiveCatalogue(code) && !live.has(market)) continue;
    offers.push({ code, rights: PACKAGES[code], amountMinor: price.amountMinor, currency });
  }
  return offers;
}
