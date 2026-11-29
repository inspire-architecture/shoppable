import type { Locale } from "@/i18n/locales";
import { affiliateDisclosure } from "./en/affiliate-disclosure";
import { imprint } from "./en/imprint";
import { privacy } from "./en/privacy";
import { terms } from "./en/terms";

export type LegalDoc = {
  title: string;
  /** ISO date (YYYY-MM-DD) of the last change to the text. */
  updated: string;
  sections: { heading: string; body: string[] }[];
};

/** The legal documents, in the order they are listed in the footer. */
export const legalDocSlugs = [
  "privacy",
  "terms",
  "affiliate-disclosure",
  "imprint",
] as const;

export type LegalDocSlug = (typeof legalDocSlugs)[number];

export function isLegalDocSlug(value: string): value is LegalDocSlug {
  return (legalDocSlugs as readonly string[]).includes(value);
}

const docs: Record<Locale, Record<LegalDocSlug, LegalDoc>> = {
  en: {
    privacy,
    terms,
    "affiliate-disclosure": affiliateDisclosure,
    imprint,
  },
};

export function getLegalDoc(locale: Locale, slug: LegalDocSlug): LegalDoc {
  return docs[locale][slug];
}
