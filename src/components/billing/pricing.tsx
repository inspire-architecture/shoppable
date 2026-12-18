"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Notice } from "@/components/auth/notice";
import { PillButton } from "@/components/ui/pill-button";
import { PACKAGE_NAMES, type PackageCode } from "@/billing/packages";
import { MARKETS, type Market } from "@/designs/types";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import type { Locale } from "@/i18n/locales";

/** A package on sale, with its price already formatted on the server. */
export type PricingOffer = { code: PackageCode; price: string };

type Problem = "signIn" | "notOnSale" | "design" | "unavailable" | "generic";

function problemOf(status: number): Problem {
  switch (status) {
    case 401:
      return "signIn";
    case 409:
      return "notOnSale";
    case 404:
      return "design";
    case 502:
      return "unavailable";
    default:
      return "generic";
  }
}

/**
 * The packages on sale in one market, a consent box and a button that opens
 * Stripe Checkout. The browser sends the package and the market only: the
 * server works out the currency and the amount.
 */
export function Pricing({
  locale,
  market,
  offers,
  designId,
  signInHref,
}: {
  locale: Locale;
  market: Market;
  offers: PricingOffer[];
  designId: string | null;
  signInHref: string;
}) {
  const t = getBillingCopy(locale).pricing;
  const ids = useId();
  const [chosen, setChosen] = useState<PackageCode | null>(offers[0]?.code ?? null);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  function marketHref(m: Market): string {
    const query = new URLSearchParams({ market: m });
    if (designId) query.set("design", designId);
    return `/${locale}/pricing?${query.toString()}`;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (chosen === null || !consent || sending) return;
    setSending(true);
    setProblem(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          package: chosen,
          market,
          ...(designId ? { designId } : {}),
          consent: true,
          locale,
        }),
      });
      const body = (await response.json().catch(() => null)) as { url?: unknown } | null;
      if (response.ok && typeof body?.url === "string") {
        window.location.assign(body.url);
        return;
      }
      setProblem(problemOf(response.status));
    } catch {
      setProblem("unavailable");
    }
    setSending(false);
  }

  return (
    <div className="grid gap-8">
      <nav aria-label={t.marketLabel} className="flex flex-wrap items-center gap-3">
        <span className="t-label">{t.marketLabel}</span>
        {MARKETS.map((m) => (
          <Link
            key={m}
            href={marketHref(m)}
            className="account-tab"
            aria-current={m === market ? "page" : undefined}
          >
            {t.markets[m]}
          </Link>
        ))}
      </nav>

      {designId ? <p className="t-lead max-w-prose-text">{t.unlocking}</p> : null}

      {offers.length === 0 ? (
        <Notice plain role="status">
          {t.noOffers}
        </Notice>
      ) : (
        <form onSubmit={submit} className="grid gap-8">
          <fieldset className="grid gap-4 lg:grid-cols-3 lg:gap-6">
            <legend className="sr-only">{t.choose}</legend>
            {offers.map((offer) => {
              const copy = t.packages[offer.code];
              const id = `${ids}-${offer.code}`;
              return (
                <label key={offer.code} htmlFor={id} className="card grid cursor-pointer gap-4 p-6 lg:p-8">
                  <span className="flex items-center gap-3">
                    <input
                      id={id}
                      type="radio"
                      name="package"
                      value={offer.code}
                      checked={chosen === offer.code}
                      onChange={() => setChosen(offer.code)}
                    />
                    <span className="t-label">{PACKAGE_NAMES[offer.code]}</span>
                  </span>
                  <span>
                    <span className="t-figure block text-[2.25rem] leading-none">{offer.price}</span>
                    <span className="mt-2 block text-sm">{t.inclTax}</span>
                  </span>
                  <span>{copy.description}</span>
                  <ul className="grid gap-1 text-sm">
                    {copy.includes.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </label>
              );
            })}
          </fieldset>

          <p className="max-w-prose-text text-sm">{t.retailers}</p>

          <label className="flex max-w-prose-text items-start gap-3">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>{t.consent}</span>
          </label>

          {problem ? (
            <Notice role="alert">
              {t.errors[problem]}
              {problem === "signIn" ? (
                <>
                  {" "}
                  <Link href={signInHref} className="underline">
                    {t.errors.signInLink}
                  </Link>
                </>
              ) : null}
            </Notice>
          ) : null}

          <div className="flex flex-wrap items-center gap-4">
            <PillButton type="submit" arrow disabled={!consent || chosen === null || sending}>
              {sending ? t.submitting : t.submit}
            </PillButton>
            <p className="text-sm">{t.payNote}</p>
          </div>
        </form>
      )}
    </div>
  );
}
