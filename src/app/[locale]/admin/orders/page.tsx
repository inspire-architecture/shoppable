import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { change } from "@/admin/aggregate";
import { connections } from "@/admin/connections";
import { isSampleData } from "@/admin/current-source";
import { formatCount, formatMoney } from "@/admin/money";
import { getOrders } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { BarChart } from "@/components/admin/bar-chart";
import { DataTable } from "@/components/admin/data-table";
import { describeChange, formatMoment } from "@/components/admin/format";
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
  return adminMetadata((await params).locale, "orders");
}

/**
 * Orders, in two layers: the outbound clicks the site records itself, and the
 * confirmed orders an affiliate network reports. A click is not an order, and
 * until a network is connected the second layer is empty and says so.
 */
export default async function AdminOrdersPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin/orders", searchParams);
  const range = parseRange(await searchParams);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getOrders(session, range));

  return (
    <AdminShell
      locale={locale}
      section="orders"
      heading={t.orders.heading}
      lead={t.orders.lead}
      range={range}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const d = loaded.data;
          const now = d.orders.current;
          const then = d.orders.previous;
          const lines = (totals: typeof now.sales) =>
            totals.length > 0 ? totals.map(formatMoney) : [t.orders.none];
          const joined = (totals: typeof now.sales) =>
            totals.length > 0 ? totals.map(formatMoney).join(" · ") : t.orders.none.toLowerCase();
          const designName = (row: (typeof d.byDesign)[number]) => {
            if (row.name === "") {
              return t.orders.noDesign;
            }
            if (row.name.startsWith("example/")) {
              return t.orders.exampleDesign(row.name.slice("example/".length));
            }
            return row.title ?? t.orders.deletedDesign;
          };
          return (
            <div className="grid gap-4 lg:gap-6">
              <div className="admin-tiles">
                <StatTile
                  label={t.orders.clicks}
                  value={formatCount(d.clicks.current)}
                  change={describeChange(change(d.clicks.current, d.clicks.previous), t.compare)}
                  before={t.compare.before(formatCount(d.clicks.previous))}
                />
                <StatTile
                  label={t.orders.orders}
                  value={formatCount(now.orders)}
                  before={t.compare.before(formatCount(then.orders))}
                />
                <StatTile
                  label={t.orders.sales}
                  lines={lines(now.sales)}
                  before={t.compare.before(joined(then.sales))}
                />
                <StatTile
                  label={t.orders.commission}
                  lines={lines(now.commission)}
                  before={t.compare.before(joined(then.commission))}
                />
              </div>

              <AdminPanel title={t.orders.chart} note={d.clicks.current === 0 ? t.orders.noClicksNote : undefined}>
                <BarChart
                  title={t.orders.chart}
                  days={d.series.map((day) => ({ day: day.day, primary: day.clicks }))}
                  primaryName={t.orders.clicks}
                  format={formatCount}
                  labels={t.chart}
                />
              </AdminPanel>

              <div className="admin-grid">
                <AdminPanel title={t.orders.byRetailer} className="lg:col-span-5">
                  <DataTable
                    caption={t.orders.byRetailer}
                    columns={[
                      { key: "retailer", label: t.orders.retailer },
                      { key: "clicks", label: t.orders.clicks, numeric: true },
                    ]}
                    rows={d.byRetailer.map((row) => ({
                      id: row.name || "none",
                      cells: {
                        retailer: {
                          text: row.name || t.orders.noRetailer,
                          share: d.clicks.current === 0 ? 0 : row.count / d.clicks.current,
                        },
                        clicks: { text: formatCount(row.count), sort: row.count },
                      },
                    }))}
                    initialSort={{ key: "clicks", dir: "desc" }}
                    empty={t.orders.noClicks}
                    labels={t.table}
                  />
                </AdminPanel>
                <AdminPanel title={t.orders.byDesign} className="lg:col-span-7">
                  <DataTable
                    caption={t.orders.byDesign}
                    columns={[
                      { key: "design", label: t.orders.design },
                      { key: "clicks", label: t.orders.clicks, numeric: true },
                    ]}
                    rows={d.byDesign.map((row) => ({
                      id: row.name || "none",
                      cells: {
                        design: {
                          text: designName(row),
                          href: row.userId ? `/${locale}/admin/users/${row.userId}` : undefined,
                          share: d.clicks.current === 0 ? 0 : row.count / d.clicks.current,
                        },
                        clicks: { text: formatCount(row.count), sort: row.count },
                      },
                    }))}
                    initialSort={{ key: "clicks", dir: "desc" }}
                    empty={t.orders.noClicks}
                    labels={t.table}
                  />
                </AdminPanel>
              </div>

              {connections.affiliateNetwork ? null : (
                <Notice plain role="status" title={t.orders.notConnectedTitle}>
                  {t.orders.notConnectedBody}
                  {d.confirmed.length === 0 ? ` ${t.orders.realAndEmpty}` : null}
                </Notice>
              )}

              <AdminPanel title={t.orders.confirmedTitle}>
                <DataTable
                  caption={t.orders.confirmedTitle}
                  columns={[
                    { key: "ordered", label: t.orders.ordered },
                    { key: "network", label: t.orders.network },
                    { key: "ref", label: t.orders.orderRef },
                    { key: "status", label: t.orders.status },
                    { key: "amount", label: t.orders.sales, numeric: true },
                    { key: "commission", label: t.orders.commission, numeric: true },
                  ]}
                  rows={d.confirmed.map((order) => {
                    const money = (amount: number | null) =>
                      amount === null || order.currency === null
                        ? { text: t.notKnown, sort: -1, muted: true }
                        : { text: formatMoney({ amount, currency: order.currency }), sort: amount };
                    return {
                      id: order.id,
                      cells: {
                        ordered: { text: formatMoment(order.orderedAt, t.notKnown), sort: order.orderedAt ?? "" },
                        network: { text: order.network ?? t.notKnown },
                        ref: { text: order.orderRef ?? t.notKnown, muted: true },
                        status: { text: order.status ?? t.notKnown },
                        amount: money(order.amount),
                        commission: money(order.commission),
                      },
                    };
                  })}
                  initialSort={{ key: "ordered", dir: "desc" }}
                  empty={t.orders.noOrders}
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
