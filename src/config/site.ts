import type { Locale } from "@/i18n/locales";

export type SiteConfig = {
  name: string;
  url: string;
  defaultLocale: Locale;
  locales: readonly Locale[];
  markets: readonly { country: "GB" | "DE"; currency: "GBP" | "EUR" }[];
  legalStatus: LegalStatus;
  company: {
    /** The name as it is registered, in Cyrillic. */
    legalName: string;
    legalNameLatin: string | null;
    country: string;
    /** The registered address in Latin script. */
    address: string | null;
    /** The registered address as the company writes it, in Bulgarian. */
    addressLocal: string | null;
    /** The Bulgarian company number (EIK, also called UIC). */
    registrationNumber: string | null;
    vatNumber: string | null;
    contactEmail: string | null;
    /**
     * The person authorised to represent the company (its managing director,
     * "Geschäftsführer"), which the German imprint must name (§ 5 DDG).
     */
    managingDirector: string | null;
  };
};

/**
 * Where the legal pages stand. "draft": not approved by anyone, and every
 * legal page says so in a banner. "owner-approved": the owner has approved the
 * texts for publication without a lawyer's review. "lawyer-reviewed": a lawyer
 * has reviewed them. Only "draft" shows the banner and blocks a launch.
 */
export type LegalStatus = "draft" | "owner-approved" | "lawyer-reviewed";

const LOCAL_SITE_URL = "http://localhost:3000";
const PRODUCTION_SITE_URL = "https://roomlinq.com";

/**
 * Turns the value of NEXT_PUBLIC_SITE_URL into the site's base URL, without a
 * trailing slash. An unset or blank value means the default: the production
 * address in a production build, the local address otherwise. Anything that
 * is not an http(s) URL throws, so a mistyped value fails the build instead
 * of ending up in the sitemap and in page metadata.
 */
export function resolveSiteUrl(
  raw: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  const value = raw?.trim() ?? "";
  if (value === "") {
    return nodeEnv === "production" ? PRODUCTION_SITE_URL : LOCAL_SITE_URL;
  }
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) {
    throw new Error(
      `NEXT_PUBLIC_SITE_URL: must be an http(s) URL, got "${raw}"`,
    );
  }
  return value.replace(/\/+$/, "");
}

// The only place the brand and the operating company are written down. The
// company details are the ones the owner supplied. A field that is `null` is
// not known; pages render it as "To be added before launch" and the launch
// check lists it. Never fill one with a guess.
export const siteConfig: SiteConfig = {
  name: "Roomlinq",
  url: resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  defaultLocale: "en",
  locales: ["en", "de"],
  markets: [
    { country: "GB", currency: "GBP" },
    { country: "DE", currency: "EUR" },
  ],
  // Approved by the owner on 1 December 2026, without a lawyer's review.
  legalStatus: "owner-approved",
  company: {
    legalName: "Крафтбилд1 ООД",
    legalNameLatin: "Kraftbuild1 Ltd",
    country: "Bulgaria",
    address: "ul. Asen Yordanov 12, Krastova Vada, Sofia, Bulgaria",
    addressLocal: "ул. „Асен Йорданов“ 12, Кръстова Вада, София, България",
    registrationNumber: "208377507",
    vatNumber: "BG208377507",
    contactEmail: "hello@kraftbuild1.com",
    // Not known yet: the owner has to supply it before launch.
    managingDirector: null,
  },
};

/**
 * The company's name for a reader of Latin script: the Latin spelling with the
 * registered name after it, or the registered name alone while the Latin
 * spelling is not known.
 */
export function companyDisplayName(company: SiteConfig["company"]): string {
  const latin = company.legalNameLatin?.trim() ?? "";
  return latin === "" ? company.legalName : `${latin} (${company.legalName})`;
}
