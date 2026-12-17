import { paymentsEnabled } from "@/billing/config";
import { type LiveMarket, liveMarkets } from "@/catalog/live-markets";
import { companyDisplayName, type SiteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import type { LegalDoc } from "@/content/legal";
import { LEGAL_UPDATED } from "../en/shared";
import { TRANSLATION_NOTE } from "./shared";

// The same switch as in the English text: links are live as soon as any
// example design links to a retailer, or a market is switched on.
const hasRetailerLinks = getAllDesigns().some((design) =>
  design.items.some((item) => item.url !== null),
);

export function affiliateDisclosureDe(
  { name: brand, company }: SiteConfig,
  live: ReadonlySet<LiveMarket> = liveMarkets(),
  payments: boolean = paymentsEnabled(),
): LegalDoc {
  return {
    title: "Hinweis zu Affiliate-Links",
    note: TRANSLATION_NOTE,
    updated: LEGAL_UPDATED,
    sections: [
      {
        heading: "Wie diese Website Geld verdient",
        body: [
          `${payments ? `${brand} hat kostenlose und kostenpflichtige Teile; Links zu Händlern können uns eine Provision einbringen.` : `${brand} ist kostenlos und soll sich über Affiliate-Provisionen finanzieren.`} Links aus einer Einkaufsliste zu einem Händler sind Affiliate-Links. Wenn Sie einem davon folgen und einen qualifizierten Kauf tätigen, zahlt der Händler oder das Affiliate-Netzwerk, mit dem er zusammenarbeitet, dem Betreiber dieser Website, ${companyDisplayName(company)}, eine Provision.`,
        ],
      },
      {
        heading: "Was es Sie kostet",
        body: [
          "Nichts. Die Provision zahlt der Händler, und sie ändert nichts an dem Preis, den Sie zahlen.",
        ],
      },
      {
        heading: "Wie Produkte ausgewählt werden",
        body: [
          "Produkte werden danach ausgewählt, wie gut sie zu Ihren Vorgaben passen (Raum, Stil, Budget und Ihre Wünsche), nicht danach, was ein Händler uns zahlt. Der Katalog, den der Assistent durchsucht, enthält keine Provisionssätze, daher kann er kein Produkt aus diesem Grund bevorzugen.",
          "Sollte sich das je ändern, steht das auf dieser Seite, bevor es geschieht.",
        ],
      },
      {
        heading: "Woran Sie die Links erkennen",
        body: [
          "Links zu Händlern gibt es nur in Einkaufslisten. Sie öffnen die Website des Händlers in einem neuen Tab und sind im Code der Seite als gesponserte Links gekennzeichnet.",
          "Sie kaufen beim Händler, nicht bei uns. Der Händler ist der Verkäufer.",
        ],
      },
      {
        heading: "Der aktuelle Stand",
        body: [
          hasRetailerLinks || live.size > 0
            ? "Einige Entwürfe auf dieser Website verlinken auf Händler. Diese Links sind Affiliate-Links wie oben beschrieben."
            : "Es sind noch keine Links zu Händlern aktiv. Die Produkte in den Beispielentwürfen und in den Entwürfen, die die Werkzeuge erstellen, dienen der Veranschaulichung: Kein Händler verkauft sie über diese Website, kein Affiliate-Netzwerk ist angebunden, und wir verdienen nichts daran. Diese Seite beschreibt, wie Links zu Händlern funktionieren werden, sobald es sie gibt.",
        ],
      },
    ],
  };
}
