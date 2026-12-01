import { de } from "./dictionaries/de";
import { en } from "./dictionaries/en";
import type { Locale } from "./locales";

/**
 * The shape of the copy, taken from the English dictionary. The German one is
 * declared with this type, so a key it lacks, or one it adds, fails the
 * typecheck.
 */
export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { en, de };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
