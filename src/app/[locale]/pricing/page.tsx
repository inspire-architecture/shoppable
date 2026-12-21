import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { signInPath } from "@/auth/return-path";
import { getBillingSource } from "@/billing/current-source";
import { offersFor } from "@/billing/offers";
import { formatMoney } from "@/budget/money";
import { liveMarkets } from "@/catalog/live-markets";
import { Notice } from "@/components/auth/notice";
import { Pricing } from "@/components/billing/pricing";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";
import { MARKETS, type Market } from "@/designs/types";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { isLocale, localeTags } from "@/i18n/locales";
import { regionFor } from "@/markets/region";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getBillingCopy(locale).pricing;
  return { title: t.title, description: t.lead, robots: { index: false } };
}

/** The packages on sale in a market. Not there at all while payments are off. */
export default async function PricingPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const source = await getBillingSource();
  if (source === null) notFound();

  const query = await searchParams;
  const asked = one(query.market)?.toUpperCase();
  // A market in the address wins; otherwise the visitor's country, then the language.
  const market: Market = MARKETS.includes(asked as Market)
    ? (asked as Market)
    : regionFor((await headers()).get("x-vercel-ip-country"), locale).market;
  const design = one(query.design);
  const designId = design !== undefined && UUID.test(design) ? design.toLowerCase() : null;

  const offers = offersFor(market, await source.listPrices(), liveMarkets()).map((offer) => ({
    code: offer.code,
    price: formatMoney({ minor: offer.amountMinor, currency: offer.currency }, localeTags[locale]),
  }));
  const here = `/${locale}/pricing${designId ? `?design=${designId}` : ""}`;
  const t = getBillingCopy(locale).pricing;

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <header className="max-w-[46rem]">
        <SectionLabel>{t.title}</SectionLabel>
        <h1 className="t-title mt-5">
          <EmphasisText text={t.heading} />
        </h1>
        <p className="t-lead mt-6 max-w-prose-text">{t.lead}</p>
      </header>
      {one(query.checkout) === "cancelled" ? (
        <div className="mt-8 max-w-[46rem]">
          <Notice plain role="status">
            {t.cancelled}
          </Notice>
        </div>
      ) : null}
      <div className="mt-10 lg:mt-12">
        <Pricing locale={locale} market={market} offers={offers} designId={designId} signInHref={signInPath(here)} />
      </div>
    </div>
  );
}
