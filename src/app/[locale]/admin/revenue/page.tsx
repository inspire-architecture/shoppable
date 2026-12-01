import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connections } from "@/admin/connections";
import { isSampleData } from "@/admin/current-source";
import { formatCount, formatMoney, formatUsd } from "@/admin/money";
import { getRevenue } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { DataTable } from "@/components/admin/data-table";
import { formatDay, formatMoment } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { StatTile } from "@/components/admin/stat-tile";
import { Notice } from "@/components/auth/notice";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "revenue");
}

/**
 * Revenue: subscriptions and payments, one total per currency. Until a
 * payment provider is connected the tables are empty and the page says why.
 */
export default async function AdminRevenuePage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin/revenue", searchParams);
  const range = parseRange(await searchParams);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getRevenue(session, range));

  return (
    <AdminShell
      locale={locale}
      section="revenue"
      heading={t.revenue.heading}
      lead={t.revenue.lead}
      range={range}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const d = loaded.data;
          const lines = (totals: typeof d.monthlyRecurring) =>
            totals.length > 0 ? totals.map(formatMoney) : [t.revenue.none];
          const joined = (totals: typeof d.monthlyRecurring) =>
            totals.length > 0 ? totals.map(formatMoney).join(" · ") : t.revenue.none.toLowerCase();
          return (
            <div className="grid gap-4 lg:gap-6">
              {connections.payments ? null : (
                <Notice plain role="status" title={t.revenue.notConnectedTitle}>
                  {t.revenue.notConnectedBody}
                  {d.payments.length === 0 && d.subscriptions.length === 0 ? ` ${t.revenue.realAndEmpty}` : null}
                </Notice>
              )}

              <div className="admin-tiles">
                <StatTile label={t.revenue.mrr} lines={lines(d.monthlyRecurring)} note={t.revenue.mrrNote} />
                <StatTile label={t.revenue.active} value={formatCount(d.activeSubscriptions)} />
                <StatTile
                  label={t.revenue.payments}
                  lines={lines(d.revenue.current)}
                  before={t.compare.before(joined(d.revenue.previous))}
                />
                <StatTile
                  label={t.revenue.paymentCount}
                  value={formatCount(d.paymentCount.current)}
                  before={t.compare.before(formatCount(d.paymentCount.previous))}
                />
              </div>

              <AdminPanel title={t.revenue.sideBySide} note={t.revenue.sideBySideNote}>
                <div className="admin-sides">
                  <div>
                    <p className="t-label">{t.revenue.revenueLabel}</p>
                    <p className="admin-side-value t-figure" data-money="in">
                      {d.revenue.current.length > 0 ? (
                        d.revenue.current.map((money) => <span key={money.currency}>{formatMoney(money)}</span>)
                      ) : (
                        <span className="text-muted">{t.revenue.none}</span>
                      )}
                    </p>
                    <p className="admin-panel-note mt-2">{t.compare.before(joined(d.revenue.previous))}</p>
                  </div>
                  <div>
                    <p className="t-label">{t.revenue.costLabel}</p>
                    <p className="admin-side-value t-figure" data-money="out">
                      <span>{formatUsd(d.costUsd.current)}</span>
                    </p>
                    <p className="admin-panel-note mt-2">
                      {t.compare.before(formatUsd(d.costUsd.previous))}. {t.usd}
                    </p>
                  </div>
                </div>
              </AdminPanel>

              <AdminPanel title={t.revenue.paymentsTable}>
                <DataTable
                  caption={t.revenue.paymentsTable}
                  columns={[
                    { key: "paid", label: t.revenue.paid },
                    { key: "user", label: t.revenue.user },
                    { key: "reference", label: t.revenue.reference },
                    { key: "amount", label: t.revenue.amount, numeric: true },
                  ]}
                  rows={d.payments.map((payment) => ({
                    id: payment.id,
                    cells: {
                      paid: { text: formatMoment(payment.paidAt, t.notKnown), sort: payment.paidAt ?? "" },
                      user:
                        payment.userId === null
                          ? { text: t.usage.deletedUser, muted: true }
                          : {
                              text: payment.email ?? t.notKnown,
                              href: `/${locale}/admin/users/${payment.userId}`,
                            },
                      reference: { text: payment.providerRef ?? t.notKnown, muted: true },
                      amount:
                        payment.amount === null || payment.currency === null
                          ? { text: t.notKnown, sort: -1, muted: true }
                          : {
                              text: formatMoney({ amount: payment.amount, currency: payment.currency }),
                              sort: payment.amount,
                            },
                    },
                  }))}
                  initialSort={{ key: "paid", dir: "desc" }}
                  empty={t.revenue.noPayments}
                  labels={t.table}
                />
              </AdminPanel>

              <AdminPanel title={t.revenue.subscriptions}>
                <DataTable
                  caption={t.revenue.subscriptions}
                  columns={[
                    { key: "user", label: t.revenue.user },
                    { key: "plan", label: t.revenue.plan },
                    { key: "status", label: t.revenue.status },
                    { key: "renews", label: t.revenue.renews },
                    { key: "monthly", label: t.revenue.monthly, numeric: true },
                  ]}
                  rows={d.subscriptions.map((subscription) => ({
                    id: subscription.userId,
                    cells: {
                      user: {
                        text: subscription.email ?? t.notKnown,
                        href: `/${locale}/admin/users/${subscription.userId}`,
                      },
                      plan: { text: subscription.plan ?? t.notKnown },
                      status: { text: subscription.status ?? t.notKnown },
                      renews:
                        subscription.currentPeriodEnd === null
                          ? { text: t.notKnown, muted: true }
                          : {
                              text: formatDay(subscription.currentPeriodEnd.slice(0, 10)),
                              sort: subscription.currentPeriodEnd,
                            },
                      monthly:
                        subscription.amount === null || subscription.currency === null
                          ? { text: t.notKnown, sort: -1, muted: true }
                          : {
                              text: formatMoney({ amount: subscription.amount, currency: subscription.currency }),
                              sort: subscription.amount,
                            },
                    },
                  }))}
                  initialSort={{ key: "user", dir: "asc" }}
                  empty={t.revenue.noSubscriptions}
                  labels={t.table}
                />
              </AdminPanel>
            </div>
          );
        })()
      ) : (
        <AdminFailed locale={locale} reason={loaded.reason} />
      )}
    </AdminShell>
  );
}
