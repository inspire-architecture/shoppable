import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { change } from "@/admin/aggregate";
import { isSampleData } from "@/admin/current-source";
import { formatCount } from "@/admin/money";
import { getTraffic } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { BarChart } from "@/components/admin/bar-chart";
import { DataTable } from "@/components/admin/data-table";
import { describeChange, formatPercent } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { StatTile } from "@/components/admin/stat-tile";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "traffic");
}

/** Country names from their codes, in English: "GB" is "United Kingdom". */
function countryName(code: string, unknown: string): string {
  if (code === "") {
    return unknown;
  }
  try {
    return new Intl.DisplayNames(["en-GB"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Traffic: visitors and page views by day, and where they went and came from. */
export default async function AdminTrafficPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin/traffic", searchParams);
  const range = parseRange(await searchParams);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getTraffic(session, range));

  return (
    <AdminShell
      locale={locale}
      section="traffic"
      heading={t.traffic.heading}
      lead={t.traffic.lead}
      range={range}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const d = loaded.data;
          const perVisitor = (views: number, visitors: number) => (visitors === 0 ? 0 : views / visitors);
          const ranked = (
            caption: string,
            first: string,
            rows: typeof d.pages,
            name: (value: string) => string,
            empty: string,
          ) => (
            <DataTable
              caption={caption}
              columns={[
                { key: "name", label: first },
                { key: "views", label: t.traffic.views, numeric: true },
                { key: "share", label: "%", numeric: true },
              ]}
              rows={rows.map((row) => ({
                id: row.name,
                cells: {
                  name: { text: name(row.name), share: row.share },
                  views: { text: formatCount(row.views), sort: row.views },
                  share: { text: formatPercent(row.share), sort: row.share, muted: true },
                },
              }))}
              initialSort={{ key: "views", dir: "desc" }}
              empty={empty}
              labels={t.table}
            />
          );
          return (
            <div className="grid gap-4 lg:gap-6">
              <div className="admin-tiles" data-columns="3">
                <StatTile
                  label={t.traffic.visitors}
                  value={formatCount(d.visitors.current)}
                  change={describeChange(change(d.visitors.current, d.visitors.previous), t.compare)}
                  before={t.compare.before(formatCount(d.visitors.previous))}
                  note={t.overview.visitorsNote}
                />
                <StatTile
                  label={t.traffic.views}
                  value={formatCount(d.views.current)}
                  change={describeChange(change(d.views.current, d.views.previous), t.compare)}
                  before={t.compare.before(formatCount(d.views.previous))}
                />
                <StatTile
                  label={t.traffic.perVisitor}
                  value={perVisitor(d.views.current, d.visitors.current).toFixed(2)}
                  before={t.compare.before(perVisitor(d.views.previous, d.visitors.previous).toFixed(2))}
                />
              </div>

              <AdminPanel title={t.traffic.chart}>
                <BarChart
                  title={t.traffic.chart}
                  days={d.series.map((day) => ({ day: day.day, primary: day.visitors, secondary: day.views }))}
                  primaryName={t.traffic.visitors}
                  secondaryName={t.traffic.views}
                  format={formatCount}
                  labels={t.chart}
                />
              </AdminPanel>

              <div className="admin-grid">
                <AdminPanel title={t.traffic.pages} className="lg:col-span-12">
                  {ranked(t.traffic.pages, t.traffic.page, d.pages, (name) => name, t.traffic.empty)}
                </AdminPanel>
                <AdminPanel title={t.traffic.referrers} note={t.traffic.referrersNote} className="lg:col-span-6">
                  {ranked(
                    t.traffic.referrers,
                    t.traffic.referrer,
                    d.referrers,
                    (name) => name,
                    t.traffic.emptyReferrers,
                  )}
                </AdminPanel>
                <AdminPanel title={t.traffic.countries} className="lg:col-span-6">
                  {ranked(
                    t.traffic.countries,
                    t.traffic.country,
                    d.countries,
                    (code) => countryName(code, t.traffic.unknownCountry),
                    t.traffic.empty,
                  )}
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
