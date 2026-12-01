import { en } from "./dictionaries/en";
import type { Locale } from "./locales";

export type Dictionary = typeof en;

// German pages use the English copy until the German dictionary is written.
const dictionaries: Record<Locale, Dictionary> = { en, de: en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
