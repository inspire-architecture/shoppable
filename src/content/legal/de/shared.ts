import type { SiteConfig } from "@/config/site";
import type { LegalBlock, LegalDocSlug, LegalInline } from "@/content/legal";

// The German legal documents translate the English ones in ../en, fact for
// fact: same sections, same lists, same tables. Change both together.

/** Shown in place of a company detail that is not known yet. */
export const PENDING_DE = "Wird vor dem Start ergänzt";

/** Above every German legal document: the English text is the one that counts. */
export const TRANSLATION_NOTE = "Diese Übersetzung dient der Information; maßgeblich ist die englische Fassung.";

export function orPendingDe(value: string | null): string {
  return value !== null && value.trim() !== "" ? value : PENDING_DE;
}

/** The contact address as a mailto link, or the pending note while it is not known. */
export function emailLinkDe(email: SiteConfig["company"]["contactEmail"]): LegalInline {
  const address = email?.trim() ?? "";
  return address === "" ? PENDING_DE : { text: address, href: `mailto:${address}` };
}

/** A link to another of the German legal documents. */
export function legalLinkDe(slug: LegalDocSlug, text: string): LegalInline {
  return { text, href: `/de/legal/${slug}` };
}

/** Where to write to the company: both forms of its address, and the email address. */
export function contactFactsDe(company: SiteConfig["company"]): LegalBlock {
  return {
    type: "facts",
    rows: [
      { label: "Anschrift", value: orPendingDe(company.address) },
      { label: "Anschrift auf Bulgarisch", value: orPendingDe(company.addressLocal) },
      { label: "E-Mail", value: [emailLinkDe(company.contactEmail)] },
    ],
  };
}
