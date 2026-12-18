import { paymentsEnabled } from "@/billing/config";
import { type LiveMarket, liveMarkets } from "@/catalog/live-markets";
import { companyDisplayName, type SiteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import type { LegalDoc } from "@/content/legal";
import { LEGAL_UPDATED } from "./shared";

// The switch behind "Where things stand now": links are live as soon as any
// example design links to a retailer, or a market is switched on in
// LIVE_CATALOG_MARKETS, where the tools place real offers with affiliate
// links. The demo catalogue the tools use elsewhere has no links.
const hasRetailerLinks = getAllDesigns().some((design) =>
  design.items.some((item) => item.url !== null),
);

export function affiliateDisclosure(
  { name: brand, company }: SiteConfig,
  live: ReadonlySet<LiveMarket> = liveMarkets(),
  payments: boolean = paymentsEnabled(),
): LegalDoc {
  return {
    title: "Affiliate disclosure",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "How this site earns money",
        body: [
          `${payments ? `${brand} has free and paid parts; retailer links may earn us a commission.` : `${brand} is free to use and is meant to be paid for through affiliate commission.`} Links from a shopping list to a retailer are affiliate links. When you follow one and make a qualifying purchase, the retailer, or the affiliate network it works with, pays a commission to the operator of this site, ${companyDisplayName(company)}.`,
        ],
      },
      {
        heading: "What it costs you",
        body: [
          "Nothing. The commission is paid by the retailer and does not change the price you pay.",
        ],
      },
      {
        heading: "How products are chosen",
        body: [
          "Products are chosen by how well they fit your brief (the room, the style, your budget and your requirements), not by what a retailer pays us. The catalogue the agent searches holds no commission rates, so it cannot prefer a product for that reason.",
          "If that ever changes, this page will say so before it does.",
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
          hasRetailerLinks || live.size > 0
            ? "Some of the designs on this site link to retailers. Those links are affiliate links as described above."
            : "No retailer links are live yet. The products in the example designs and in the designs the tools make are illustrative: no retailer sells them through this site, no affiliate network is connected and we earn nothing from them. This page describes how retailer links will work once they are added.",
        ],
      },
    ],
  };
}
