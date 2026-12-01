import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { change } from "@/admin/aggregate";
import { isSampleData } from "@/admin/current-source";
import { formatCompact, formatCount, formatUsd, formatUsdAxis } from "@/admin/money";
import { getUsage } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { BarChart } from "@/components/admin/bar-chart";
import { DataTable } from "@/components/admin/data-table";
import { describeChange } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { StatTile } from "@/components/admin/stat-tile";
import { Notice } from "@/components/auth/notice";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { getTool } from "@/tools/registry";
import { renderCostUsd } from "@/usage/prices";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "usage");
}

/** Usage and cost: what the model and the pictures cost, by day, tool, model and user. */
export default async function AdminUsagePage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin/usage", searchParams);
  const range = parseRange(await searchParams);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getUsage(session, range));

  return (
    <AdminShell
      locale={locale}
      section="usage"
      heading={t.usage.heading}
      lead={t.usage.lead}
      range={range}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const d = loaded.data;
          const now = d.totals.current;
          const then = d.totals.previous;
          const tokens = (totals: typeof now) => totals.inputTokens + totals.outputTokens;
          return (
            <div className="grid gap-4 lg:gap-6">
              {now.unpricedTurns > 0 ? (
                <Notice plain role="status" title={t.usage.unpricedTitle}>
                  {t.usage.unpriced(now.unpricedTurns)}
                </Notice>
              ) : null}

              <div className="admin-tiles">
                <StatTile
                  label={t.usage.cost}
                  value={formatUsd(now.costUsd)}
                  change={describeChange(change(now.costUsd, then.costUsd), t.compare)}
                  before={t.compare.before(formatUsd(then.costUsd))}
                  note={t.usd}
                />
                <StatTile
                  label={t.usage.tokens}
                  value={formatCompact(tokens(now))}
                  change={describeChange(change(tokens(now), tokens(then)), t.compare)}
                  before={t.compare.before(formatCompact(tokens(then)))}
                  note={`${formatCount(now.inputTokens)} ${t.usage.inputTokens.toLowerCase()}, ${formatCount(now.outputTokens)} ${t.usage.outputTokens.toLowerCase()}`}
                />
                <StatTile
                  label={t.usage.turns}
                  value={formatCount(now.modelTurns)}
                  change={describeChange(change(now.modelTurns, then.modelTurns), t.compare)}
                  before={t.compare.before(formatCount(then.modelTurns))}
                  note={`${t.usage.modelCost}: ${formatUsd(now.modelCostUsd)}`}
                />
                <StatTile
                  label={t.usage.renders}
                  value={formatCount(now.renders)}
                  change={describeChange(change(now.renders, then.renders), t.compare)}
                  before={t.compare.before(formatCount(then.renders))}
                  note={`${t.usage.renderCost}: ${formatUsd(now.renderCostUsd)}. ${t.usage.perRender(formatUsd(renderCostUsd()))}`}
                />
              </div>

              <AdminPanel title={t.usage.chart} note={t.usd}>
                <BarChart
                  title={t.usage.chart}
                  days={d.series.map((day) => ({ day: day.day, primary: day.costUsd }))}
                  primaryName={t.usage.cost}
                  format={formatUsd}
                  axisFormat={formatUsdAxis}
                  labels={t.chart}
                />
              </AdminPanel>

              <div className="admin-grid">
                <AdminPanel title={t.usage.byTool} className="lg:col-span-7">
                  <DataTable
                    caption={t.usage.byTool}
                    columns={[
                      { key: "tool", label: t.usage.tool },
                      { key: "turns", label: t.usage.turns, numeric: true },
                      { key: "renders", label: t.usage.renders, numeric: true },
                      { key: "tokens", label: t.usage.tokens, numeric: true },
                      { key: "cost", label: t.usage.cost, numeric: true },
                    ]}
                    rows={d.byTool.map((tool) => ({
                      id: tool.toolSlug,
                      cells: {
                        tool: { text: getTool(tool.toolSlug)?.name ?? (tool.toolSlug || t.usage.noTool) },
                        turns: { text: formatCount(tool.modelTurns), sort: tool.modelTurns },
                        renders: { text: formatCount(tool.renders), sort: tool.renders },
                        tokens: { text: formatCompact(tool.tokens), sort: tool.tokens },
                        cost: { text: formatUsd(tool.costUsd), sort: tool.costUsd },
                      },
                    }))}
                    initialSort={{ key: "cost", dir: "desc" }}
                    empty={t.usage.empty}
                    labels={t.table}
                  />
                </AdminPanel>

                <AdminPanel title={t.usage.byModel} className="lg:col-span-5">
                  <DataTable
                    caption={t.usage.byModel}
                    columns={[
                      { key: "model", label: t.usage.model },
                      { key: "turns", label: t.usage.turns, numeric: true },
                      { key: "tokens", label: t.usage.tokens, numeric: true },
                      { key: "cost", label: t.usage.cost, numeric: true },
                    ]}
                    rows={d.byModel.map((model) => ({
                      id: model.model,
                      cells: {
                        model: { text: model.model || t.notKnown },
                        turns: { text: formatCount(model.turns), sort: model.turns },
                        tokens: {
                          text: formatCompact(model.inputTokens + model.outputTokens),
                          sort: model.inputTokens + model.outputTokens,
                        },
                        // No price is not a cost of nothing: it says so.
                        cost:
                          model.costUsd === null
                            ? { text: t.priceNotSet, sort: -1, muted: true }
                            : {
                                text: formatUsd(model.costUsd),
                                sort: model.costUsd,
                                detail: model.unpricedTurns > 0 ? t.priceNotSet : undefined,
                              },
                      },
                    }))}
                    initialSort={{ key: "cost", dir: "desc" }}
                    empty={t.usage.empty}
                    labels={t.table}
                  />
                </AdminPanel>

                <AdminPanel title={t.usage.byUser} note={t.usage.byUserNote} className="lg:col-span-12">
                  <DataTable
                    caption={t.usage.byUser}
                    columns={[
                      { key: "user", label: t.usage.user },
                      { key: "events", label: t.usage.events, numeric: true },
                      { key: "renders", label: t.usage.renders, numeric: true },
                      { key: "cost", label: t.usage.cost, numeric: true },
                    ]}
                    rows={d.byUser.map((user) => ({
                      id: user.userId || "deleted",
                      cells: {
                        user:
                          user.userId === ""
                            ? { text: t.usage.deletedUser }
                            : {
                                text: user.email ?? t.notKnown,
                                href: `/${locale}/admin/users/${user.userId}`,
                              },
                        events: { text: formatCount(user.events), sort: user.events },
                        renders: { text: formatCount(user.renders), sort: user.renders },
                        cost: { text: formatUsd(user.costUsd), sort: user.costUsd },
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
