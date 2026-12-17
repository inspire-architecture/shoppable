import type { Market } from "@/designs/types";
import type { OrderStatus } from "@/billing/source";
import type { PackageCode } from "@/billing/packages";
import type { Locale } from "@/i18n/locales";

// The words of the paid packages: pricing, checkout, orders and projects.
// They are shown only while payments are switched on, so they live apart
// from the main dictionaries, whose pages must not change while it is off.

type PackageCopy = { description: string; includes: readonly string[] };

const en = {
  tabs: { orders: "Orders", projects: "Projects" },
  pricing: {
    title: "Packages",
    heading: "Pick a *package*",
    lead: "Pay once for a package. There is no subscription.",
    marketLabel: "Prices for",
    markets: { GB: "United Kingdom (GBP)", DE: "Germany (EUR)" } satisfies Record<Market, string>,
    inclTax: "incl. VAT",
    packages: {
      basic: { description: "One design at full resolution.", includes: ["1 high-resolution design", "Basic recommendations"] },
      smart: {
        description: "Real furniture for one room, within your budget.",
        includes: ["3 variations", "Real furniture", "Shopping list with purchase links", "Budget breakdown"],
      },
      complete: {
        description: "Your whole home, room by room.",
        includes: ["Up to 5 rooms", "Several variations per room", "A budget per room", "One shopping list for the home"],
      },
    } satisfies Record<PackageCode, PackageCopy>,
    retailers: "Furniture is bought from retailers, not from us.",
    noOffers: "Packages are not on sale in this market yet.",
    unlocking: "Paying unlocks the design you chose at full resolution.",
    choose: "Choose a package",
    consent:
      "I want my package to start immediately. I understand that once it starts I lose my right to cancel within 14 days.",
    submit: "Continue to payment",
    submitting: "Opening Stripe…",
    payNote: "Payment is handled by Stripe. We never see your card details.",
    cancelled: "The payment was cancelled. Nothing was charged.",
    errors: {
      signIn: "Please sign in with a confirmed email address to buy a package.",
      signInLink: "Sign in",
      notOnSale: "This package is no longer on sale in this market.",
      design: "This design can no longer be unlocked.",
      unavailable: "Stripe could not be reached. Nothing was charged; please try again.",
      generic: "Something went wrong. Nothing was charged; please try again.",
    },
  },
  orders: {
    title: "Orders",
    lead: "Every package you bought, newest first.",
    empty: "You have not bought a package yet.",
    toPricing: "See the packages",
    orderTitle: (name: string) => `Order: ${name}`,
    doneHeading: "Thank you for your order",
    placed: "Placed",
    amount: "Amount",
    status: "Status",
    open: "Open",
    statuses: {
      pending: "Waiting for Stripe to confirm the payment",
      paid: "Paid",
      expired: "The payment was not completed",
      failed: "The payment could not be accepted",
      refunded: "Refunded",
      partially_refunded: "Partly refunded",
    } satisfies Record<OrderStatus, string>,
    explain: {
      pending: "This usually takes a few seconds. Refresh the page to check again.",
      paid: "Your project is ready.",
      expired: "The checkout closed before a payment was made. Nothing was charged.",
      failed: "No project was created. If money was taken, it will be refunded.",
      refunded: "The payment was refunded and the package is no longer active.",
      partially_refunded: "Part of the payment was refunded. The designs you made stay unlocked.",
    } satisfies Record<OrderStatus, string>,
    refresh: "Refresh",
    openProject: "Open the project",
    back: "All orders",
  },
};

export type BillingCopy = typeof en;

const de: BillingCopy = {
  tabs: { orders: "Bestellungen", projects: "Projekte" },
  pricing: {
    title: "Pakete",
    heading: "Wählen Sie ein *Paket*",
    lead: "Sie zahlen einmal für ein Paket. Es gibt kein Abonnement.",
    marketLabel: "Preise für",
    markets: { GB: "Vereinigtes Königreich (GBP)", DE: "Deutschland (EUR)" },
    inclTax: "inkl. MwSt.",
    packages: {
      basic: { description: "Ein Entwurf in voller Auflösung.", includes: ["1 Entwurf in hoher Auflösung", "Grundlegende Empfehlungen"] },
      smart: {
        description: "Echte Möbel für einen Raum, innerhalb Ihres Budgets.",
        includes: ["3 Varianten", "Echte Möbel", "Einkaufsliste mit Kauflinks", "Aufschlüsselung des Budgets"],
      },
      complete: {
        description: "Ihr ganzes Zuhause, Raum für Raum.",
        includes: ["Bis zu 5 Räume", "Mehrere Varianten je Raum", "Ein Budget je Raum", "Eine Einkaufsliste für das Zuhause"],
      },
    },
    retailers: "Möbel kaufen Sie bei den Händlern, nicht bei uns.",
    noOffers: "In diesem Markt werden noch keine Pakete angeboten.",
    unlocking: "Mit der Zahlung schalten Sie den gewählten Entwurf in voller Auflösung frei.",
    choose: "Paket wählen",
    consent:
      "Ich möchte, dass mein Paket sofort beginnt. Mir ist bekannt, dass ich mit Beginn mein Widerrufsrecht von 14 Tagen verliere.",
    submit: "Weiter zur Zahlung",
    submitting: "Stripe wird geöffnet…",
    payNote: "Die Zahlung wickelt Stripe ab. Ihre Kartendaten sehen wir nie.",
    cancelled: "Die Zahlung wurde abgebrochen. Es wurde nichts berechnet.",
    errors: {
      signIn: "Bitte melden Sie sich mit einer bestätigten E-Mail-Adresse an, um ein Paket zu kaufen.",
      signInLink: "Anmelden",
      notOnSale: "Dieses Paket wird in diesem Markt nicht mehr angeboten.",
      design: "Dieser Entwurf kann nicht mehr freigeschaltet werden.",
      unavailable: "Stripe war nicht erreichbar. Es wurde nichts berechnet; bitte versuchen Sie es erneut.",
      generic: "Etwas ist schiefgegangen. Es wurde nichts berechnet; bitte versuchen Sie es erneut.",
    },
  },
  orders: {
    title: "Bestellungen",
    lead: "Alle Pakete, die Sie gekauft haben, die neuesten zuerst.",
    empty: "Sie haben noch kein Paket gekauft.",
    toPricing: "Pakete ansehen",
    orderTitle: (name: string) => `Bestellung: ${name}`,
    doneHeading: "Vielen Dank für Ihre Bestellung",
    placed: "Bestellt",
    amount: "Betrag",
    status: "Status",
    open: "Öffnen",
    statuses: {
      pending: "Wir warten auf die Bestätigung der Zahlung durch Stripe",
      paid: "Bezahlt",
      expired: "Die Zahlung wurde nicht abgeschlossen",
      failed: "Die Zahlung konnte nicht angenommen werden",
      refunded: "Erstattet",
      partially_refunded: "Teilweise erstattet",
    },
    explain: {
      pending: "Das dauert meist nur ein paar Sekunden. Laden Sie die Seite neu, um es erneut zu prüfen.",
      paid: "Ihr Projekt ist bereit.",
      expired: "Der Bezahlvorgang wurde geschlossen, bevor gezahlt wurde. Es wurde nichts berechnet.",
      failed: "Es wurde kein Projekt angelegt. Falls Geld abgebucht wurde, wird es erstattet.",
      refunded: "Die Zahlung wurde erstattet, und das Paket ist nicht mehr aktiv.",
      partially_refunded: "Ein Teil der Zahlung wurde erstattet. Ihre erstellten Entwürfe bleiben freigeschaltet.",
    },
    refresh: "Neu laden",
    openProject: "Projekt öffnen",
    back: "Alle Bestellungen",
  },
};

const copies: Record<Locale, BillingCopy> = { en, de };

export function getBillingCopy(locale: Locale): BillingCopy {
  return copies[locale];
}
