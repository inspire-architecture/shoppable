import { type SiteConfig, siteConfig } from "@/config/site";
import type { Locale } from "@/i18n/locales";
import { affiliateDisclosureDe } from "./de/affiliate-disclosure";
import { cookiesDe } from "./de/cookies";
import { imprintDe } from "./de/imprint";
import { privacyDe } from "./de/privacy";
import { termsDe } from "./de/terms";
import { affiliateDisclosure } from "./en/affiliate-disclosure";
import { cookies } from "./en/cookies";
import { imprint } from "./en/imprint";
import { privacy } from "./en/privacy";
import { terms } from "./en/terms";

/** A run of text, or a link: to a page of this site, a web address or a mailto address. */
export type LegalInline = string | { text: string; href: string };

/** A paragraph: plain text, or text with links in it. */
export type LegalText = string | readonly LegalInline[];

/** What a section is made of. A bare `LegalText` is a paragraph. */
export type LegalBlock =
  | LegalText
  /** A bulleted list. */
  | { type: "list"; items: LegalText[] }
  /** Labelled facts, such as the company's details: a definition list. */
  | { type: "facts"; rows: { label: string; value: LegalText }[] }
  /**
   * A table. The caption names it for screen readers; the first cell of a
   * row is the row's header. On a narrow screen each row becomes a block
   * with the column names beside the values.
   */
  | { type: "table"; caption: string; columns: string[]; rows: LegalText[][] };

export type LegalDoc = {
  title: string;
  /** A note shown above the text, such as which language version prevails. */
  note?: string;
  /** ISO date (YYYY-MM-DD) of the last change to the text. */
  updated: string;
  sections: { heading: string; body: LegalBlock[] }[];
};

/** The legal documents, in the order they are listed in the footer. */
export const legalDocSlugs = [
  "privacy",
  "terms",
  "cookies",
  "affiliate-disclosure",
  "imprint",
] as const;

export type LegalDocSlug = (typeof legalDocSlugs)[number];

export function isLegalDocSlug(value: string): value is LegalDocSlug {
  return (legalDocSlugs as readonly string[]).includes(value);
}

/** A document is written from the site's configuration, so a test can pass its own. */
type LegalDocBuilder = (config: SiteConfig) => LegalDoc;

// The German documents translate the English ones fact for fact; the
// English text prevails, and every German page says so at the top.
const docs: Record<Locale, Record<LegalDocSlug, LegalDocBuilder>> = {
  en: {
    privacy,
    terms,
    cookies,
    "affiliate-disclosure": affiliateDisclosure,
    imprint,
  },
  de: {
    privacy: privacyDe,
    terms: termsDe,
    cookies: cookiesDe,
    "affiliate-disclosure": affiliateDisclosureDe,
    imprint: imprintDe,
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
