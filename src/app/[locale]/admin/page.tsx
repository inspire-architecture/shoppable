import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { change } from "@/admin/aggregate";
import { isSampleData } from "@/admin/current-source";
import { formatCompact, formatCount, formatMoney, formatUsd } from "@/admin/money";
import { getOverview } from "@/admin/queries";
import { parseRange, rangeQuery } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, adminPath, AdminShell } from "@/components/admin/admin-shell";
import { BarChart } from "@/components/admin/bar-chart";
import { DataTable } from "@/components/admin/data-table";
import { describeChange } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { StatTile } from "@/components/admin/stat-tile";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { getTool } from "@/tools/registry";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "overview");
}

/** The overview: every figure of the period beside the period before it. */
export default async function AdminOverviewPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  // Before anything is read: only an administrator gets past this line.
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin", searchParams);
  const range = parseRange(await searchParams);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getOverview(session, range));
  const carry = `?${rangeQuery(range)}`;
  const more = (section: "traffic" | "usage") => (
    <Link href={`${adminPath(locale, section)}${carry}`} className="link t-small font-medium">
      {t.overview.more}
    </Link>
  );

  return (
    <AdminShell
      locale={locale}
      section="overview"
      heading={t.overview.heading}
      lead={t.overview.lead}
      range={range}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const o = loaded.data;
          const count = (label: string, figure: { current: number; previous: number }, note?: string) => (
            <StatTile
              label={label}
              value={formatCount(figure.current)}
              change={describeChange(change(figure.current, figure.previous), t.compare)}
              before={t.compare.before(formatCount(figure.previous))}
              note={note}
            />
          );
          return (
            <div className="grid gap-4 lg:gap-6">
              <div className="admin-tiles">
                {count(t.overview.tiles.visitors, o.visitors, t.overview.visitorsNote)}
                {count(t.overview.tiles.views, o.views)}
                {count(t.overview.tiles.signups, o.signups)}
                {count(t.overview.tiles.designs, o.designs)}
                <StatTile
                  label={t.overview.tiles.tokens}
                  value={formatCompact(o.tokens.current)}
                  change={describeChange(change(o.tokens.current, o.tokens.previous), t.compare)}
                  before={t.compare.before(formatCompact(o.tokens.previous))}
                />
                <StatTile
                  label={t.overview.tiles.cost}
                  value={formatUsd(o.costUsd.current)}
                  change={describeChange(change(o.costUsd.current, o.costUsd.previous), t.compare)}
                  before={t.compare.before(formatUsd(o.costUsd.previous))}
                  note={o.unpricedTurns > 0 ? t.usage.unpricedTitle : t.usd}
                />
                <StatTile
                  label={t.overview.tiles.revenue}
                  lines={o.revenue.current.length > 0 ? o.revenue.current.map(formatMoney) : [t.overview.noRevenue]}
                  before={t.compare.before(
                    o.revenue.previous.length > 0
                      ? o.revenue.previous.map(formatMoney).join(" · ")
                      : t.overview.noRevenue.toLowerCase(),
                  )}
                  note={o.revenue.current.length === 0 ? t.overview.paymentsNote : undefined}
                />
                {count(t.overview.tiles.clicks, o.clicks)}
              </div>

              <AdminPanel title={t.overview.trafficChart} aside={more("traffic")}>
                <BarChart
                  title={t.overview.trafficChart}
                  days={o.series.map((day) => ({ day: day.day, primary: day.visitors, secondary: day.views }))}
                  primaryName={t.traffic.visitors}
                  secondaryName={t.traffic.views}
                  format={formatCount}
                  labels={t.chart}
                />
              </AdminPanel>

              <AdminPanel title={t.overview.money} note={t.overview.moneyNote}>
                <div className="admin-sides">
                  <div>
                    <p className="t-label">{t.overview.moneyIn}</p>
                    <p className="admin-side-value t-figure" data-money="in">
                      {o.revenue.current.length > 0 ? (
                        o.revenue.current.map((money) => <span key={money.currency}>{formatMoney(money)}</span>)
                      ) : (
                        <span className="text-muted">{t.overview.noRevenue}</span>
                      )}
                    </p>
                    {o.revenue.current.length === 0 ? (
                      <p className="admin-panel-note mt-2">{t.overview.paymentsNote}</p>
                    ) : null}
                  </div>
                  <div>
                    <p className="t-label">{t.overview.moneyOut}</p>
                    <p className="admin-side-value t-figure" data-money="out">
                      <span>{formatUsd(o.costUsd.current)}</span>
                    </p>
                    <p className="admin-panel-note mt-2">{t.usd}</p>
                  </div>
                </div>
              </AdminPanel>

              <div className="admin-grid">
                <AdminPanel title={t.overview.topPages} aside={more("traffic")} className="lg:col-span-6">
                  <DataTable
                    caption={t.overview.topPages}
                    columns={[
                      { key: "page", label: t.traffic.page },
                      { key: "views", label: t.traffic.views, numeric: true },
                    ]}
                    rows={o.topPages.map((page) => ({
                      id: page.name,
                      cells: {
                        page: { text: page.name, share: page.share },
                        views: { text: formatCount(page.views), sort: page.views },
                      },
                    }))}
                    initialSort={{ key: "views", dir: "desc" }}
                    empty={t.traffic.empty}
                    labels={t.table}
                  />
                </AdminPanel>
                <AdminPanel title={t.overview.toolCosts} aside={more("usage")} className="lg:col-span-6">
                  <DataTable
                    caption={t.overview.toolCosts}
                    columns={[
                      { key: "tool", label: t.usage.tool },
                      { key: "renders", label: t.usage.renders, numeric: true },
                      { key: "cost", label: t.usage.cost, numeric: true },
                    ]}
                    rows={o.toolCosts.map((tool) => ({
                      id: tool.toolSlug,
                      cells: {
                        tool: { text: getTool(tool.toolSlug)?.name ?? (tool.toolSlug || t.usage.noTool) },
                        renders: { text: formatCount(tool.renders), sort: tool.renders },
                        cost: { text: formatUsd(tool.costUsd), sort: tool.costUsd },
                      },
                    }))}
                    initialSort={{ key: "cost", dir: "desc" }}
                    empty={t.usage.empty}
                    labels={t.table}
                  />
                </AdminPanel>
              </div>
            </div>
          );
        })()
      ) : (
        <AdminFailed locale={locale} reason={loaded.reason} />
      )}
    </AdminShell>
  );
}
