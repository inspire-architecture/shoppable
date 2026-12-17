import { siteConfig } from "@/config/site";

/** The languages of the site, in the order the language switch shows them. */
export type Locale = "en" | "de";

export function isLocale(value: string): value is Locale {
  return (siteConfig.locales as readonly string[]).includes(value);
}

/**
 * The language and region of each locale, as `hreflang` and `Intl` take it:
 * English is written for the United Kingdom, German for Germany.
 */
export const localeTags: Record<Locale, string> = {
  en: "en-GB",
  de: "de-DE",
};

/** Each language's name in that language, as the language switch reads it out. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  de: "Deutsch",
};

/**
 * The same page in another locale: the first segment of the path is the
 * locale, and everything after it stays as it is. URLs keep their English
 * slugs in every language, so this is the only change. The admin panel is in
 * English only, so from there the other language's home page is the target.
 */
export function pathInLocale(pathname: string, target: Locale): string {
  const rest = pathname.replace(/^\/[^/]+/, "");
  if (target !== "en" && /^\/admin(?:\/|$)/.test(rest)) {
    return `/${target}`;
  }
  return `/${target}${rest}`;
}
