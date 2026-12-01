import { getAllDesigns } from "@/content/designs";
import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { LEGAL_UPDATED } from "./shared";

const hasRetailerLinks = getAllDesigns().some((design) =>
  design.items.some((item) => item.url !== null),
);

export function affiliateDisclosure({ name: brand, company }: SiteConfig): LegalDoc {
  return {
    title: "Affiliate disclosure",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "How this site earns money",
        body: [
          `${brand} is paid for through affiliate commission. Links from a shopping list to a retailer are affiliate links. When you follow one and make a qualifying purchase, the retailer pays a commission to the operator of this site, ${companyDisplayName(company)}.`,
        ],
      },
      {
        heading: "What it costs you",
        body: [
          "Nothing. The commission is paid by the retailer and does not change the price you pay.",
        ],
      },
      {
        heading: "How to recognise the links",
        body: [
          "Retailer links appear only in shopping lists. They open the retailer's own website in a new tab and are marked as sponsored links in the page code.",
          "You buy from the retailer, not from us. The retailer is the seller.",
        ],
      },
      {
        heading: "Where things stand now",
        body: [
          hasRetailerLinks
            ? "Some of the example designs on this site link to retailers. Those links are affiliate links as described above."
            : "The example designs on this site do not link to retailers yet, and we have not announced any retailer partnerships. This page describes how retailer links will work once they are added.",
        ],
      },
    ],
  };
}
