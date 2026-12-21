import { defaultMarket } from "@/billing/offers";
import type { Market } from "@/designs/types";
import type { Locale } from "@/i18n/locales";

// Which market a visitor starts in. A country that has a market of its own
// starts there, whatever the page's language; any other country starts in the
// language's market and is told that the shops in it may not deliver there.
// A market is only added here once its retailers deliver to that country.

export type Region = {
  /** ISO 3166-1 alpha-2 code the host's edge reported, or null when it is not known. */
  country: string | null;
  market: Market;
  /** Whether the shops of `market` deliver to `country`; null when the country is not known. */
  served: boolean | null;
};

const MARKET_BY_COUNTRY: Readonly<Record<string, Market>> = { GB: "GB", DE: "DE" };

/** The country code in a header such as x-vercel-ip-country, or null. */
export function normalizeCountry(raw: string | null | undefined): string | null {
  const code = raw?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : null;
}

export function regionFor(rawCountry: string | null | undefined, locale: Locale): Region {
  const country = normalizeCountry(rawCountry);
  if (country === null) {
    return { country: null, market: defaultMarket(locale), served: null };
  }
  const own = MARKET_BY_COUNTRY[country];
  return own === undefined
    ? { country, market: defaultMarket(locale), served: false }
    : { country, market: own, served: true };
}
