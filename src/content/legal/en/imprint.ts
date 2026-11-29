import type { LegalDoc } from "@/content/legal";
import { brand, company, orPending } from "./shared";

export const imprint: LegalDoc = {
  title: "Imprint",
  updated: "2026-11-29",
  sections: [
    {
      heading: "Operator of this site",
      body: [
        `${brand} is operated by ${company.legalName}.`,
        `Company name in Latin script: ${orPending(company.legalNameLatin)}`,
        `Country of registration: ${company.country}`,
        `Registered address: ${orPending(company.address)}`,
        `Company registration number: ${orPending(company.registrationNumber)}`,
        `VAT number: ${orPending(company.vatNumber)}`,
      ],
    },
    {
      heading: "Contact",
      body: [`Email: ${orPending(company.contactEmail)}`],
    },
  ],
};
