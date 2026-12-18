import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSampleData } from "@/admin/current-source";
import { requireAdmin } from "@/auth/admin";
import { getBillingSource } from "@/billing/current-source";
import { PACKAGE_CODES, PACKAGE_NAMES } from "@/billing/packages";
import { AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { formatMoment } from "@/components/admin/format";
import { adminInEnglish, adminMetadata } from "@/components/admin/load";
import { PriceEditor } from "@/components/admin/price-editor";
import type { Currency } from "@/designs/types";
import { adminCopy } from "@/i18n/dictionaries/admin";
import { isLocale } from "@/i18n/locales";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

const CURRENCIES: readonly Currency[] = ["EUR", "GBP"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "pricing");
}

/**
 * The prices of the paid packages: one row per package, one column per
 * currency, each with its amount, whether it is on sale, and who changed it
 * last. Only while payments are on; otherwise this address does not exist.
 */
export default async function AdminPricingPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdmin();
  const source = await getBillingSource();
  if (source === null) notFound();
  await adminInEnglish(locale, "/admin/pricing", searchParams);
  const t = adminCopy.pricing;
  const prices = await source.listPrices();

  return (
    <AdminShell locale={locale} section="pricing" heading={t.heading} lead={t.lead} sample={isSampleData()}>
      <AdminPanel title={t.table} note={t.note}>
        <table aria-label={t.table} className="w-full text-left text-sm">
          <thead>
            <tr>
              <th scope="col">{t.package}</th>
              {CURRENCIES.map((currency) => (
                <th key={currency} scope="col">
                  {t.price(currency)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PACKAGE_CODES.map((code) => (
              <tr key={code}>
                <th scope="row">{PACKAGE_NAMES[code]}</th>
                {CURRENCIES.map((currency) => {
                  const price = prices.find((p) => p.packageCode === code && p.currency === currency);
                  return (
                    <td key={currency} className="py-3 align-top">
                      <PriceEditor
                        packageCode={code}
                        name={PACKAGE_NAMES[code]}
                        currency={currency}
                        amountMinor={price?.amountMinor ?? null}
                        active={price?.active ?? false}
                      />
                      <p className="mt-1 text-xs text-muted">
                        {price === undefined
                          ? t.notSet
                          : price.updatedBy === null
                            ? t.seeded(formatMoment(price.updatedAt, ""))
                            : t.lastEdit(price.updatedBy, formatMoment(price.updatedAt, ""))}
                      </p>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </AdminPanel>
    </AdminShell>
  );
}
