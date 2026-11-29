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

// The only place the brand and the operating company are written down.
// Company fields that are `null` are not known yet; pages render them as
// "To be added before launch". Do not fill them with guesses.
export const siteConfig: SiteConfig = {
  name: "Shoppable",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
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
