import type { Locale } from "./locales";

// The company's country is written in English in src/config/site.ts. These
// are its names in the site's other languages; a country that is not listed
// keeps its English name.
const names: Record<Exclude<Locale, "en">, Record<string, string>> = {
  de: { Bulgaria: "Bulgarien", "United Kingdom": "Vereinigtes Königreich", Germany: "Deutschland" },
};

/** A country's name, given in English, in the language of a page. */
export function countryName(country: string, locale: Locale): string {
  return locale === "en" ? country : (names[locale][country] ?? country);
}
