import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { change } from "@/admin/aggregate";
import { connections } from "@/admin/connections";
import { isSampleData } from "@/admin/current-source";
import { formatCount, formatMoney } from "@/admin/money";
import { getOrders } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { getBillingSource } from "@/billing/current-source";
import { PACKAGE_NAMES } from "@/billing/packages";
import type { Order } from "@/billing/source";
import { formatMoney as formatMinor } from "@/budget/money";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { BarChart } from "@/components/admin/bar-chart";
import { DataTable } from "@/components/admin/data-table";
import { describeChange, formatMoment } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { RefundButton } from "@/components/admin/refund-button";
import { StatTile } from "@/components/admin/stat-tile";
import { Notice } from "@/components/auth/notice";
import { adminCopy } from "@/i18n/dictionaries/admin";
import { isLocale } from "@/i18n/locales";

/**
 * The orders of the paid packages, newest first, with the Stripe ids and a
 * full refund for an order that took money. A failed order that has a
 * payment intent was charged without a project: it needs a refund.
 */
function PaymentsPanel({ orders }: { orders: Order[] }) {
  const t = adminCopy.payments;
  const money = (minor: number, currency: Order["currency"]) => formatMinor({ minor, currency }, "en-GB");
  return (
    <AdminPanel title={t.title} note={t.lead}>
      {orders.length === 0 ? (
        <p>{t.empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label={t.title} className="w-full text-left text-sm">
            <thead>
              <tr>
                <th scope="col">{t.placed}</th>
                <th scope="col">{t.customer}</th>
                <th scope="col">{t.package}</th>
                <th scope="col" className="text-right">
                  {t.amount}
                </th>
                <th scope="col">{t.status}</th>
                <th scope="col">{t.stripe}</th>
                <th scope="col">{t.action}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const charged = order.status === "failed" && order.stripePaymentIntent !== null;
                const refundable =
                  order.stripePaymentIntent !== null &&
                  (order.status === "paid" || order.status === "partially_refunded" || charged);
                return (
                  <tr key={order.id} className="border-t border-line align-top">
                    <td className="py-3">{formatMoment(order.createdAt, adminCopy.notKnown)}</td>
                    <td className="py-3">{order.customerEmail}</td>
                    <td className="py-3">{PACKAGE_NAMES[order.packageCode]}</td>
                    <td className="py-3 text-right">{money(order.amountMinor, order.currency)}</td>
                    <td className="py-3">
                      {charged ? <strong>{t.chargedNotFulfilled}</strong> : order.status}
                      {order.refundedMinor > 0 ? (
                        <span className="block text-muted">{t.refunded(money(order.refundedMinor, order.currency))}</span>
                      ) : null}
                    </td>
                    <td className="py-3 font-mono text-xs">
                      {order.stripeSessionId !== null ? <span className="block">{order.stripeSessionId}</span> : null}
                      {order.stripePaymentIntent !== null ? (
                        <span className="block">{order.stripePaymentIntent}</span>
                      ) : null}
                    </td>
                    <td className="py-3">{refundable ? <RefundButton orderId={order.id} /> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminPanel>
  );
}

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
  const t = adminCopy;
  const loaded = await load(() => getOrders(session, range));
  const billing = await getBillingSource();
  const payments = billing === null ? null : await billing.listAllOrders({ limit: 50, before: null }).catch(() => null);

  return (
    <AdminShell
      locale={locale}
      section="orders"
      heading={t.orders.heading}
      lead={t.orders.lead}
      range={range}
      sample={isSampleData()}
    >
      {billing !== null ? (
        <div className="mb-4 lg:mb-6">
          {payments === null ? <AdminFailed reason="failed" /> : <PaymentsPanel orders={payments} />}
        </div>
      ) : null}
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
        <AdminFailed reason={loaded.reason} />
      )}
    </AdminShell>
  );
}
