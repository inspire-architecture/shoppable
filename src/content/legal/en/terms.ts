import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalDoc } from "@/content/legal";
import { LEGAL_UPDATED } from "./shared";

export function terms({ name: brand, company }: SiteConfig): LegalDoc {
  return {
    title: "Terms of use",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "About this site",
        body: [
          `${brand} is a room design tool that is still in development. This site describes the tool and shows example designs. The tool itself is not available yet.`,
          `The site is operated by ${companyDisplayName(company)}, ${company.country}. The company details are on the imprint page.`,
        ],
      },
      {
        heading: "Example designs",
        body: [
          "The designs in the gallery are examples. The rooms, products, prices and measurements in them are illustrative. They are not offers, and a product shown in an example may not be available to buy.",
        ],
      },
      {
        heading: "Buying from retailers",
        body: [
          "We do not sell furniture. Where a shopping list links to a retailer, any purchase you make is made from that retailer. The retailer is the seller, and the contract of sale is between you and the retailer, including payment, delivery, returns and complaints about the product.",
          "Prices and availability are set by the retailer and can change. The price shown on the retailer's website when you order is the one that applies.",
        ],
      },
      {
        heading: "Affiliate links",
        body: [
          "Links to retailers are affiliate links. The operator earns a commission on qualifying purchases made through them, and this does not change the price you pay. The affiliate disclosure page explains this in full.",
        ],
      },
      {
        heading: "Accuracy and availability",
        body: [
          "We take care to keep this site accurate, but it is provided as it is, without a promise that it is free of errors or always available.",
          "Nothing in these terms limits the rights you have under consumer law in your country.",
        ],
      },
      {
        heading: "Changes to these terms",
        body: [
          "These terms will be revised before the design tool opens. The date at the top shows when the text was last changed.",
        ],
      },
    ],
  };
}
