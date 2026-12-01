import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { countryName } from "@/i18n/countries";
import { LEGAL_UPDATED } from "../en/shared";
import { emailLinkDe, orPendingDe, TRANSLATION_NOTE } from "./shared";

// The German Impressum (§ 5 DDG), with the details of the English imprint.
// Every detail comes from src/config/site.ts; one that is not known reads
// "Wird vor dem Start ergänzt" and is listed by `npm run check:launch`.

export function imprintDe({ name: brand, company }: SiteConfig): LegalDoc {
  return {
    title: "Impressum",
    note: TRANSLATION_NOTE,
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Betreiber dieser Website",
        body: [
          `${brand} wird von folgendem Unternehmen betrieben.`,
          {
            type: "facts",
            rows: [
              { label: "Eingetragener Name", value: company.legalName },
              { label: "Name in lateinischer Schrift", value: orPendingDe(company.legalNameLatin) },
              { label: "Eingetragene Anschrift", value: orPendingDe(company.address) },
              { label: "Anschrift auf Bulgarisch", value: orPendingDe(company.addressLocal) },
              { label: "Land", value: countryName(company.country, "de") },
              {
                label: "Registernummer (EIK)",
                value: orPendingDe(company.registrationNumber),
              },
              { label: "Umsatzsteuer-Identifikationsnummer", value: orPendingDe(company.vatNumber) },
              { label: "Geschäftsführer", value: orPendingDe(company.managingDirector) },
            ],
          },
        ],
      },
      {
        heading: "Kontakt",
        body: [
          {
            type: "facts",
            rows: [{ label: "E-Mail", value: [emailLinkDe(company.contactEmail)] }],
          },
        ],
      },
      {
        heading: "Verantwortlich für den Inhalt",
        body: [
          `Verantwortlich für den Inhalt dieser Website: ${companyDisplayName(company)}, unter der oben genannten Anschrift.`,
        ],
      },
    ],
  };
}
