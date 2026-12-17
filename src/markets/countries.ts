import type { Currency } from "@/budget/money";

// The countries RoomMakeover AI is built for. A country is "covered" only once
// a product source for it is connected; until then the site must not claim
// to furnish rooms there. VAT rates are the standard rates as known on the
// date given and must be re-verified before a country is switched on.

export type CountryCode = "DE" | "FR" | "GB" | "US" | "IT" | "ES" | "NL" | "BG";

export type Country = {
  code: CountryCode;
  /** The English name. */
  name: string;
  currency: Currency;
  /** The default language, as an ISO 639-1 code. */
  language: string;
  /** The standard VAT rate in basis points; null where there is no national VAT. */
  vatBasisPoints: number | null;
  /** Whether consumer shelf prices already include tax. */
  shelfPricesIncludeTax: boolean;
  postalCode: RegExp;
  coverage: "not-covered" | "covered";
  vatSource: string;
  vatAsOf: string;
};

const VAT_SOURCE = "standard VAT rate as known on 2026-12-17; re-verify before covering the country";
const VAT_AS_OF = "2026-12-17";

function country(
  code: CountryCode,
  name: string,
  currency: Currency,
  language: string,
  vatBasisPoints: number | null,
  postalCode: RegExp,
): Country {
  return {
    code,
    name,
    currency,
    language,
    vatBasisPoints,
    // US shelf prices exclude sales tax, which varies by state and city.
    shelfPricesIncludeTax: code !== "US",
    postalCode,
    coverage: "not-covered",
    vatSource: code === "US" ? "no national VAT; sales tax varies by state and city" : VAT_SOURCE,
    vatAsOf: VAT_AS_OF,
  };
}

export const countries: readonly Country[] = [
  country("DE", "Germany", "EUR", "de", 1900, /^\d{5}$/),
  country("FR", "France", "EUR", "fr", 2000, /^\d{5}$/),
  country("GB", "United Kingdom", "GBP", "en", 2000, /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i),
  country("US", "United States", "USD", "en", null, /^\d{5}(-\d{4})?$/),
  country("IT", "Italy", "EUR", "it", 2200, /^\d{5}$/),
  country("ES", "Spain", "EUR", "es", 2100, /^\d{5}$/),
  country("NL", "Netherlands", "EUR", "nl", 2100, /^\d{4} ?[A-Z]{2}$/i),
  // Bulgaria uses the euro from 1 January 2026.
  country("BG", "Bulgaria", "EUR", "bg", 2000, /^\d{4}$/),
];

export function getCountry(code: string): Country | undefined {
  return countries.find((c) => c.code === code);
}

export function isValidPostalCode(code: CountryCode, value: string): boolean {
  const c = getCountry(code);
  return c !== undefined && c.postalCode.test(value.trim());
}
