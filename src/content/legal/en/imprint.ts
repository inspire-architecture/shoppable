import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { emailLink, LEGAL_UPDATED, orPending } from "./shared";

// The German Impressum (../de/imprint.ts) gives the same details. Every
// detail comes from src/config/site.ts; one that is not known reads "To be
// added before launch".

export function imprint({ name: brand, company }: SiteConfig): LegalDoc {
  return {
    title: "Imprint",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Operator of this site",
        body: [
          `${brand} is operated by the following company.`,
          {
            type: "facts",
            rows: [
              { label: "Registered name", value: company.legalName },
              { label: "Name in Latin script", value: orPending(company.legalNameLatin) },
              { label: "Registered address", value: orPending(company.address) },
              { label: "Address in Bulgarian", value: orPending(company.addressLocal) },
              { label: "Country", value: company.country },
              {
                label: "Company registration number (EIK)",
                value: orPending(company.registrationNumber),
              },
              { label: "VAT number", value: orPending(company.vatNumber) },
              { label: "Managing director", value: orPending(company.managingDirector) },
            ],
          },
        ],
      },
      {
        heading: "Contact",
        body: [
          {
            type: "facts",
            rows: [{ label: "Email", value: [emailLink(company.contactEmail)] }],
          },
        ],
      },
      {
        heading: "Responsible for the content",
        body: [
          `Responsible for the content of this site: ${companyDisplayName(company)}, at the address above.`,
        ],
      },
    ],
  };
}
