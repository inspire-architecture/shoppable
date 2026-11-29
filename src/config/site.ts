import type { Locale } from "@/i18n/locales";

export type SiteConfig = {
  name: string;
  url: string;
  defaultLocale: Locale;
  locales: readonly Locale[];
  markets: readonly { country: "GB" | "DE"; currency: "GBP" | "EUR" }[];
  legalReviewed: boolean;
  company: {
    legalName: string;
    legalNameLatin: string | null;
    country: string;
    address: string | null;
    registrationNumber: string | null;
    vatNumber: string | null;
    contactEmail: string | null;
  };
};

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

// The only place the brand and the operating company are written down.
// Company fields that are `null` are not known yet; pages render them as
// "To be added before launch". Do not fill them with guesses.
export const siteConfig: SiteConfig = {
  name: "Roomlinq",
  url: resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  defaultLocale: "en",
  locales: ["en"],
  markets: [
    { country: "GB", currency: "GBP" },
    { country: "DE", currency: "EUR" },
  ],
  legalReviewed: false,
  company: {
    legalName: "Крафтбилд1 ООД",
    legalNameLatin: null,
    country: "Bulgaria",
    address: null,
    registrationNumber: null,
    vatNumber: null,
    contactEmail: null,
  },
};
