import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { PACKAGE_NAMES } from "@/billing/packages";
import { formatMoney } from "@/budget/money";
import { AccountShell } from "@/components/account/account-shell";
import { PillButton } from "@/components/ui/pill-button";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { isLocale, localeTags } from "@/i18n/locales";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getBillingCopy(locale).orders;
  return { title: t.title, description: t.lead, robots: { index: false } };
}

/** The signed-in customer's orders, newest first. */
export default async function OrdersPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const source = await getBillingSource();
  if (source === null) notFound();
  const session = await requireUser(`/${locale}/account/orders`);
  const orders = await source.listOrders(session.userId);
  const t = getBillingCopy(locale).orders;

  return (
    <AccountShell locale={locale} current="orders" heading={t.title} lead={t.lead} paidTabs>
      {orders.length === 0 ? (
        <div className="grid justify-items-start gap-6">
          <p>{t.empty}</p>
          <PillButton href={`/${locale}/pricing`} variant="ghost" arrow>
            {t.toPricing}
          </PillButton>
        </div>
      ) : (
        <ul className="grid gap-4">
          {orders.map((order) => (
            <li key={order.id} className="card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="t-label">{PACKAGE_NAMES[order.packageCode]}</p>
                <p className="mt-2 text-sm">
                  {formatDate(order.createdAt.slice(0, 10), locale)} ·{" "}
                  {formatMoney({ minor: order.amountMinor, currency: order.currency }, localeTags[locale])} ·{" "}
                  {t.statuses[order.status]}
                </p>
              </div>
              <Link href={`/${locale}/account/orders/${order.id}`} className="underline">
                {t.open}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
