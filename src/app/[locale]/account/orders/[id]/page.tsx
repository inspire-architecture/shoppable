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

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getBillingCopy(locale).orders.title, robots: { index: false } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One order, as the database has it. Coming back from Stripe changes only the
 * heading: the status is whatever the webhook has recorded so far.
 */
export default async function OrderPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const source = await getBillingSource();
  if (source === null) notFound();
  const here = `/${locale}/account/orders/${id}`;
  const session = await requireUser(here);
  const order = UUID.test(id) ? await source.getOrderForUser(session.userId, id) : null;
  if (order === null) notFound();

  const t = getBillingCopy(locale).orders;
  const project =
    order.status === "paid" || order.status === "partially_refunded"
      ? (await source.listProjects(session.userId)).find((p) => p.orderId === order.id)
      : undefined;
  const done = (await searchParams).checkout === "done";
  const name = PACKAGE_NAMES[order.packageCode];

  return (
    <AccountShell
      locale={locale}
      current="orders"
      heading={done ? t.doneHeading : t.orderTitle(name)}
      lead={t.statuses[order.status]}
      paidTabs
    >
      <div className="card grid max-w-[46rem] gap-6 p-6 lg:p-8">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt className="t-label">{t.placed}</dt>
          <dd>{formatDate(order.createdAt.slice(0, 10), locale)}</dd>
          <dt className="t-label">{t.amount}</dt>
          <dd>{formatMoney({ minor: order.amountMinor, currency: order.currency }, localeTags[locale])}</dd>
          <dt className="t-label">{t.status}</dt>
          <dd>{t.statuses[order.status]}</dd>
        </dl>
        <p>{t.explain[order.status]}</p>
        <div className="flex flex-wrap gap-4">
          {order.status === "pending" ? (
            <PillButton href={here} variant="ghost">
              {t.refresh}
            </PillButton>
          ) : null}
          {project ? (
            <PillButton href={`/${locale}/account/projects/${project.id}`} arrow>
              {t.openProject}
            </PillButton>
          ) : null}
          <Link href={`/${locale}/account/orders`} className="self-center underline">
            {t.back}
          </Link>
        </div>
      </div>
    </AccountShell>
  );
}
