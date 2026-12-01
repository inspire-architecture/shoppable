import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { emailLink, LEGAL_UPDATED, orPending } from "./shared";

export function imprint({ name: brand, company }: SiteConfig): LegalDoc {
  return {
    title: "Imprint",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Operator of this site",
        body: [
          `${brand} is operated by ${companyDisplayName(company)}.`,
          `Registered name: ${company.legalName}`,
          `Company name in Latin script: ${orPending(company.legalNameLatin)}`,
          `Country of registration: ${company.country}`,
          `Registered address: ${orPending(company.address)}`,
          `Registered address in Bulgarian: ${orPending(company.addressLocal)}`,
          `Company registration number (EIK): ${orPending(company.registrationNumber)}`,
          `VAT number: ${orPending(company.vatNumber)}`,
        ],
      },
      {
        heading: "Contact",
        body: [["Email: ", emailLink(company.contactEmail)]],
      },
    ],
  };
}
