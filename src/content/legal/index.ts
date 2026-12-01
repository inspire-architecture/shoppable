import { type SiteConfig, siteConfig } from "@/config/site";
import type { Locale } from "@/i18n/locales";
import { affiliateDisclosure } from "./en/affiliate-disclosure";
import { imprint } from "./en/imprint";
import { privacy } from "./en/privacy";
import { terms } from "./en/terms";

/** A run of text, or a link: to a page of this site, a web address or a mailto address. */
export type LegalInline = string | { text: string; href: string };

/** A paragraph: plain text, or text with links in it. */
export type LegalText = string | readonly LegalInline[];

export type LegalDoc = {
  title: string;
  /** ISO date (YYYY-MM-DD) of the last change to the text. */
  updated: string;
  sections: { heading: string; body: LegalText[] }[];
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

/** A document is written from the site's configuration, so a test can pass its own. */
type LegalDocBuilder = (config: SiteConfig) => LegalDoc;

const docs: Record<Locale, Record<LegalDocSlug, LegalDocBuilder>> = {
  en: {
    privacy,
    terms,
    "affiliate-disclosure": affiliateDisclosure,
    imprint,
  },
};

/**
 * A legal document as it reads for a configuration: the site's own unless
 * another is given. Company details come from the configuration only.
 */
export function getLegalDoc(
  locale: Locale,
  slug: LegalDocSlug,
  config: SiteConfig = siteConfig,
): LegalDoc {
  return docs[locale][slug](config);
}
