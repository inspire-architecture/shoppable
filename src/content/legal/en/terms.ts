import { paymentsEnabled } from "@/billing/config";
import { type LiveMarket, liveMarkets } from "@/catalog/live-markets";
import { companyDisplayName, type SiteConfig } from "@/config/site";
import type { LegalBlock, LegalDoc } from "@/content/legal";
import { contactFacts, emailLink, LEGAL_UPDATED, legalLink } from "./shared";

// These terms describe the service as it is today: free, in development, and
// with illustrative products and no retailer links unless a market is switched
// on in LIVE_CATALOG_MARKETS (src/catalog/live-markets.ts), where the tools
// place real offers reached through affiliate links. Change them in the same
// commit as anything they describe (accounts, limits, links, payments).
// With payments switched on (src/billing/config.ts) they also describe the
// paid packages and the right to cancel; with it off they read as before.

const MARKETS: readonly LiveMarket[] = ["GB", "DE"];
const MARKET_NAMES: Record<LiveMarket, string> = { GB: "the United Kingdom", DE: "Germany" };

function places(markets: LiveMarket[]): string {
  return markets.map((market) => MARKET_NAMES[market]).join(" and ");
}

/** "Example designs and demo products", as it reads with these markets switched on. */
function productsSection(live: ReadonlySet<LiveMarket>): { heading: string; body: string[] } {
  const on = MARKETS.filter((market) => live.has(market));
  const off = MARKETS.filter((market) => !live.has(market));
  if (on.length === 0) {
    return {
      heading: "Example designs and demo products",
      body: [
        "The designs in the gallery are examples, and the products the tools place today come from a demo catalogue. Their names, prices and sizes are illustrative. They are not offers, no retailer sells them through this site, and they have no links.",
      ],
    };
  }
  return {
    heading: "Example designs and products",
    body: [
      "The designs in the gallery are examples; their products and prices are illustrative.",
      `In ${places(on)}, the products the tools place are real offers from the retailers named with them, reached through affiliate links. The retailer is the seller, and its own website is what counts: name, price, stock and delivery are as the retailer last reported them and can change before you buy. We never buy anything on your behalf.`,
      ...(off.length > 0
        ? [
            `In ${places(off)}, the products remain illustrative: they are not offers, no retailer sells them through this site, and they have no links.`,
          ]
        : []),
    ],
  };
}

/** "Free allowance and limits", or with payments on, the paid packages too. */
function allowanceSection(payments: boolean): { heading: string; body: LegalBlock[] } {
  const allowance =
    "Each account has a free allowance of designs in a calendar month; your account page shows the current number and how many you have used. We also limit what the tools may cost us in a day, and pause them for the rest of that day once the limit is reached.";
  if (!payments) {
    return {
      heading: "Free allowance and limits",
      body: [
        "The service is free. There are no payments and nothing to subscribe to.",
        allowance,
        "The allowance and the limits can change at any time. If paid plans are ever offered, these terms will be updated first and nothing will be charged without your agreement.",
      ],
    };
  }
  return {
    heading: "Free allowance and paid packages",
    body: [
      allowance,
      "A design made within the free allowance is a preview at a lower resolution. You can also buy a design package. You pay once; there is no subscription. The packages are:",
      {
        type: "list",
        items: [
          "Basic: one design at full resolution, for one room, with basic recommendations.",
          "Smart Shopping: three designs at full resolution for one room, with real furniture, a shopping list with purchase links and a budget breakdown.",
          "Complete Home: up to fifteen designs at full resolution for up to five rooms, with a budget for each room and one shopping list for the whole home.",
        ],
      },
      "Smart Shopping and Complete Home are sold only where the tools place real offers from retailers. The pricing page shows what is on sale for your country and what each package costs.",
      "Prices include VAT. Payment is processed by Stripe; we do not see or keep your card details. Your order page shows each order and its status.",
      "What you buy from us is the design service only. We do not sell furniture: you buy it from the retailers, under their terms, as described below.",
      "A package's designs stay unlocked while the package is active. If a payment is refunded in full or disputed, its designs become previews again.",
    ],
  };
}

/** "Your right to cancel": only while payments are on. */
function cancelSection(company: SiteConfig["company"]): { heading: string; body: LegalBlock[] } {
  return {
    heading: "Your right to cancel",
    body: [
      "As a consumer you normally have 14 days to cancel a contract for digital content or a digital service, without giving a reason.",
      "A package starts as soon as it is paid for: its designs can be made and unlocked at once. Before you pay, you confirm this request: “I want my package to start immediately. I understand that once it starts I lose my right to cancel within 14 days.” Because you ask for the package to start at once and acknowledge this, the right to cancel ends when the package starts.",
      "This does not affect your statutory rights if the service is faulty or not as described.",
      [
        "If something has gone wrong with a package, or you want to ask for a refund, write to us at ",
        emailLink(company.contactEmail),
        " with the date of the order. We answer every request.",
      ],
    ],
  };
}

export function terms(
  { name: brand, company }: SiteConfig,
  live: ReadonlySet<LiveMarket> = liveMarkets(),
  payments: boolean = paymentsEnabled(),
): LegalDoc {
  const linksLive = live.size > 0;
  return {
    title: "Terms of use",
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "In short",
        body: [
          {
            type: "list",
            items: [
              payments
                ? `${brand} is in development. It is free to use within a small monthly allowance, and offers paid design packages.`
                : `${brand} is in development and free to use within a small monthly allowance.`,
              "The pictures it makes are illustrations. Measure before you buy anything.",
              linksLive
                ? "We do not sell furniture. When you follow a link to a shop, you buy from the retailer."
                : "We do not sell furniture. When links to shops are added, you buy from the retailer.",
              "Your photos stay yours, and you can delete your designs and your account at any time.",
            ],
          },
        ],
      },
      {
        heading: "Who we are",
        body: [
          [
            `${brand} is run by ${companyDisplayName(company)}, a company registered in ${company.country}. The full company details are on the `,
            legalLink("imprint", "imprint"),
            ".",
          ],
          "By creating an account or using the design tools you agree to these terms. If you do not agree, please do not use them.",
        ],
      },
      {
        heading: "The service is in development",
        body: [
          `${brand} furnishes a photo of your room with a chat agent and gives you a picture and a list of the products in it. It is still being built. Tools may change, stop working for a time, or be withdrawn, and we may pause the service without notice.`,
          "Because it is unfinished, do not rely on it as the only place your designs are kept. Save a copy of any picture you want to keep.",
        ],
      },
      {
        heading: "Your account",
        body: [
          {
            type: "list",
            items: [
              "You need an account to use the tools, with an email address that you have confirmed.",
              "Give an email address that is yours, keep your password to yourself, and tell us if you think someone else has used your account.",
              "An account is for one person. The service is not meant for anyone under 16.",
              "You can delete your account under Settings. Your profile, your designs and their pictures are then deleted.",
              "We may suspend or close an account that breaks these terms.",
            ],
          },
        ],
      },
      {
        heading: "What you may and may not do",
        body: [
          "When you use the tools:",
          {
            type: "list",
            items: [
              "upload only photos that you have the right to upload;",
              "do not upload pictures of other people's private spaces without their permission, and avoid photos that show people;",
              "do not upload or ask for anything unlawful, and do not use the tools to harass or deceive anyone;",
              "do not try to get round the limits, to reach other people's accounts or designs, or to overload or take apart the service;",
              "do not use scripts or other automated means to operate the tools.",
            ],
          },
        ],
      },
      {
        heading: "Your photos and your designs",
        body: [
          [
            "Your photos stay yours. By uploading one you allow us to store it and to pass it to the service providers that run the agent and generate the pictures, only so that the tools can work for you. The ",
            legalLink("privacy", "privacy policy"),
            " names those providers.",
          ],
          "You may use the pictures made for you for your own purposes, including sharing them. We claim no ownership of them. We do not show your photos or your designs to other users, and we do not use them as examples.",
          "The pictures are made by an AI model, so we cannot promise that a picture is unique or that nobody else will be given a similar one.",
        ],
      },
      {
        heading: "The pictures are illustrations",
        body: [
          "The pictures are AI-generated illustrations of how a room might look. They are not plans, measurements or professional advice.",
          {
            type: "list",
            items: [
              "Sizes, proportions, colours and materials in a picture can differ from the real room and the real product.",
              "A piece that appears to fit in the picture may not fit in your room. Measure before you buy.",
              "The picture may change details of the room, such as walls, windows or floors, even when asked not to.",
            ],
          },
          "The agent's replies can be wrong too. Check anything that matters before you act on it.",
        ],
      },
      productsSection(live),
      allowanceSection(payments),
      ...(payments ? [cancelSection(company)] : []),
      {
        heading: "Links to retailers",
        body: [
          linksLive
            ? "Links to retailers lead to third-party shops that we do not run."
            : "No retailer links are live yet. When they are added, they will lead to third-party shops that we do not run.",
          {
            type: "list",
            items: [
              "The retailer is the seller. Your contract for anything you buy is with the retailer, who takes payment and handles delivery, returns and complaints about the product.",
              "Prices and availability are set by the retailer and can change. The price on the retailer's site when you order is the one that applies.",
              [
                "We may earn a commission on what you buy, at no cost to you. The ",
                legalLink("affiliate-disclosure", "affiliate disclosure"),
                " explains how.",
              ],
            ],
          },
        ],
      },
      {
        heading: "Our responsibility to you",
        body: [
          payments
            ? "We provide the service with reasonable care. The free service is provided as it is. For paid packages your statutory rights as a consumer apply. We do not promise that the service will always be available, that a picture will be accurate, or that a design will be kept for ever."
            : "We provide the service with reasonable care, but it is free, unfinished and provided as it is. We do not promise that it will always be available, that a picture will be accurate, or that a design will be kept for ever.",
          "Nothing in these terms limits or excludes our liability where the law does not allow it. That includes liability for death or personal injury caused by our negligence, for fraud, for intent and gross negligence, and any rights you have as a consumer that cannot be taken away.",
          "Apart from that, and as far as the law allows, we are liable only for loss that was a foreseeable result of our breaking a duty that is essential to the service. We are not liable for what you buy from a retailer, for a product that does not fit or look as it did in a picture, or for loss arising from your own breach of these terms.",
        ],
      },
      {
        heading: "Law and disputes",
        body: [
          "These terms are governed by the law of Bulgaria.",
          "If you are a consumer, this does not take away the mandatory consumer protection of the country where you live, and you may bring a claim in the courts of that country.",
          "Please write to us first if something has gone wrong. Most things can be sorted out that way.",
        ],
      },
      {
        heading: "Changes to these terms",
        body: [
          "We will update these terms as the service changes. The date at the top shows when the text was last changed. If a change matters to how you use your account, we will say so on this page.",
        ],
      },
      {
        heading: "Contact",
        body: [companyDisplayName(company), contactFacts(company)],
      },
    ],
  };
}
