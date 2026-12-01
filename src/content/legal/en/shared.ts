import type { SiteConfig } from "@/config/site";
import type { LegalBlock, LegalDocSlug, LegalInline } from "@/content/legal";

/** Shown in place of a company detail that is not known yet. */
export const PENDING = "To be added before launch";

/** The day the owner approved the legal texts as they stand. */
export const LEGAL_UPDATED = "2026-12-01";

/** The lifetime the sign-in library gives its cookies. Checked against the library in the tests. */
export const SESSION_COOKIE_DAYS = 400;

export function orPending(value: string | null): string {
  return value !== null && value.trim() !== "" ? value : PENDING;
}

/** The contact address as a mailto link, or the pending note while it is not known. */
export function emailLink(email: SiteConfig["company"]["contactEmail"]): LegalInline {
  const address = email?.trim() ?? "";
  return address === "" ? PENDING : { text: address, href: `mailto:${address}` };
}

/** A link to another of the English legal documents. */
export function legalLink(slug: LegalDocSlug, text: string): LegalInline {
  return { text, href: `/en/legal/${slug}` };
}

/** Where to write to the company: both forms of its address, and the email address. */
export function contactFacts(company: SiteConfig["company"]): LegalBlock {
  return {
    type: "facts",
    rows: [
      { label: "Address", value: orPending(company.address) },
      { label: "Address in Bulgarian", value: orPending(company.addressLocal) },
      { label: "Email", value: [emailLink(company.contactEmail)] },
    ],
  };
}
