import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { type Locale, localeTags } from "./locales";

/**
 * The address of one page in every language, keyed by hreflang ("en-GB",
 * "de-DE"), with "x-default" for a visitor whose language is neither: the
 * English page. `path` is the part after the locale, "" for the home page.
 * The paths keep their English slugs in every language. With `base`, the
 * addresses are absolute.
 */
export function languageAlternates(path: string, base = ""): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of siteConfig.locales) {
    languages[localeTags[locale]] = `${base}/${locale}${path}`;
  }
  languages["x-default"] = `${base}/${siteConfig.defaultLocale}${path}`;
  return languages;
}

/** The canonical address of a page and its other languages, for its metadata. */
export function pageAlternates(locale: Locale, path: string): NonNullable<Metadata["alternates"]> {
  return { canonical: `/${locale}${path}`, languages: languageAlternates(path) };
}
