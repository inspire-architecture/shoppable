import { type Money, sumByCurrency } from "./money";
import { daysOf, inPeriod, type Period } from "./range";
import type {
  AffiliateOrder,
  ClickDay,
  CountryDay,
  DesignDay,
  PageDay,
  Payment,
  ReferrerDay,
  SignupDay,
  Subscription,
  TrafficDay,
  UsageDay,
  UserUsageDay,
} from "./source";

/** A picture: free ones, and those made with a paid project. */
function isRender(kind: string): boolean {
  return kind === "render" || kind === "project-render";
}

// The arithmetic of the admin panel: plain functions over the daily rows.
// Each takes the period it is asked about, so the same rows serve the chosen
// range and the equal period before it. No server code.

function within<T extends { day: string }>(rows: readonly T[], period: Period): T[] {
  return rows.filter((row) => inPeriod(row.day, period));
}

/** Adds dollars in millionths, the precision the database keeps. */
function addUsd(values: readonly number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value * 1_000_000, 0)) / 1_000_000;
}

function total(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

/**
 * How a figure changed against the period before, as a fraction (0.25 is a
 * quarter more). Null when there is nothing to compare with.
 */
export function change(current: number, previous: number): number | null {
  if (previous === 0) {
    return null;
  }
  return (current - previous) / previous;
}

// ---------- Traffic ----------

/**
 * Page views and visitors of a period. A visitor is counted once a day: the
 * hash that tells visitors apart changes daily, so the figure is the sum of
 * each day's visitors, and someone who comes on two days counts twice.
 */
export function trafficTotals(rows: readonly TrafficDay[], period: Period): { views: number; visitors: number } {
  const days = within(rows, period);
  return { views: total(days.map((day) => day.views)), visitors: total(days.map((day) => day.visitors)) };
}

/** One entry for every day of the period, with zeros for days without a row. */
export function trafficSeries(rows: readonly TrafficDay[], period: Period): TrafficDay[] {
  const byDay = new Map(within(rows, period).map((row) => [row.day, row]));
  return daysOf(period).map((day) => byDay.get(day) ?? { day, views: 0, visitors: 0 });
}

export type Ranked = { name: string; views: number; /** Of the list's total, 0 to 1. */ share: number };

function rank(pairs: readonly [string, number][], limit: number): Ranked[] {
  const sums = new Map<string, number>();
  for (const [name, views] of pairs) {
    sums.set(name, (sums.get(name) ?? 0) + views);
  }
  const all = total([...sums.values()]);
  return [...sums]
    .sort(([aName, a], [bName, b]) => b - a || (aName < bName ? -1 : 1))
    .slice(0, limit)
    .map(([name, views]) => ({ name, views, share: all === 0 ? 0 : views / all }));
}

export function topPages(rows: readonly PageDay[], period: Period, limit = 10): Ranked[] {
  return rank(within(rows, period).map((row) => [row.path, row.views]), limit);
}

export function topReferrers(rows: readonly ReferrerDay[], period: Period, limit = 10): Ranked[] {
  return rank(within(rows, period).map((row) => [row.referrerHost, row.views]), limit);
}

/** By country code; views without a known country are listed under "". */
export function topCountries(rows: readonly CountryDay[], period: Period, limit = 10): Ranked[] {
  return rank(within(rows, period).map((row) => [row.country ?? "", row.views]), limit);
}

// ---------- Usage and cost ----------

export type UsageTotals = {
  inputTokens: number;
  outputTokens: number;
  modelTurns: number;
  renders: number;
  /** US dollars. */
  costUsd: number;
  modelCostUsd: number;
  renderCostUsd: number;
  /** Model turns that have no cost because their model has no price. */
  unpricedTurns: number;
};

export function usageTotals(rows: readonly UsageDay[], period: Period): UsageTotals {
  const days = within(rows, period);
  const model = days.filter((row) => row.kind === "model");
  const renders = days.filter((row) => isRender(row.kind));
  return {
    inputTokens: total(model.map((row) => row.inputTokens)),
    outputTokens: total(model.map((row) => row.outputTokens)),
    modelTurns: total(model.map((row) => row.events)),
    renders: total(renders.map((row) => row.events)),
    costUsd: addUsd(days.map((row) => row.costUsd)),
    modelCostUsd: addUsd(model.map((row) => row.costUsd)),
    renderCostUsd: addUsd(renders.map((row) => row.costUsd)),
    unpricedTurns: total(model.map((row) => row.unpriced)),
  };
}

export type CostDay = { day: string; costUsd: number; modelCostUsd: number; renderCostUsd: number };

export function costSeries(rows: readonly UsageDay[], period: Period): CostDay[] {
  const days = within(rows, period);
  return daysOf(period).map((day) => {
    const ofDay = days.filter((row) => row.day === day);
    return {
      day,
      costUsd: addUsd(ofDay.map((row) => row.costUsd)),
      modelCostUsd: addUsd(ofDay.filter((row) => row.kind === "model").map((row) => row.costUsd)),
      renderCostUsd: addUsd(ofDay.filter((row) => isRender(row.kind)).map((row) => row.costUsd)),
    };
  });
}

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const name = key(row);
    groups.set(name, [...(groups.get(name) ?? []), row]);
  }
  return groups;
}

export type ToolCost = {
  toolSlug: string;
  modelTurns: number;
  renders: number;
  tokens: number;
  costUsd: number;
  unpricedTurns: number;
};

/** Cost by tool, dearest first. Usage without a tool is listed under "". */
export function costByTool(rows: readonly UsageDay[], period: Period): ToolCost[] {
  return [...groupBy(within(rows, period), (row) => row.toolSlug ?? "")]
    .map(([toolSlug, group]) => {
      const model = group.filter((row) => row.kind === "model");
      return {
        toolSlug,
        modelTurns: total(model.map((row) => row.events)),
        renders: total(group.filter((row) => isRender(row.kind)).map((row) => row.events)),
        tokens: total(model.map((row) => row.inputTokens + row.outputTokens)),
        costUsd: addUsd(group.map((row) => row.costUsd)),
        unpricedTurns: total(model.map((row) => row.unpriced)),
      };
    })
    .sort((a, b) => b.costUsd - a.costUsd || (a.toolSlug < b.toolSlug ? -1 : 1));
}

export type ModelCost = {
  model: string;
  turns: number;
  inputTokens: number;
  outputTokens: number;
  /** Null when none of the model's turns has a price: there is no cost to show, not a cost of 0. */
  costUsd: number | null;
  unpricedTurns: number;
};

/** Token use and cost by model, of model turns only. */
export function costByModel(rows: readonly UsageDay[], period: Period): ModelCost[] {
  const model = within(rows, period).filter((row) => row.kind === "model");
  return [...groupBy(model, (row) => row.model ?? "")]
    .map(([name, group]) => {
      const turns = total(group.map((row) => row.events));
      const unpricedTurns = total(group.map((row) => row.unpriced));
      return {
        model: name,
        turns,
        inputTokens: total(group.map((row) => row.inputTokens)),
        outputTokens: total(group.map((row) => row.outputTokens)),
        costUsd: turns > 0 && unpricedTurns >= turns ? null : addUsd(group.map((row) => row.costUsd)),
        unpricedTurns,
      };
    })
    .sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1) || (a.model < b.model ? -1 : 1));
}

export type UserCost = { userId: string; events: number; renders: number; costUsd: number };

/** Cost by user, dearest first. Usage of deleted accounts is listed under "". */
export function costByUser(rows: readonly UserUsageDay[], period: Period, limit = 10): UserCost[] {
  return [...groupBy(within(rows, period), (row) => row.userId ?? "")]
    .map(([userId, group]) => ({
      userId,
      events: total(group.map((row) => row.events)),
      renders: total(group.map((row) => row.renders)),
      costUsd: addUsd(group.map((row) => row.costUsd)),
    }))
    .sort((a, b) => b.costUsd - a.costUsd || b.events - a.events || (a.userId < b.userId ? -1 : 1))
    .slice(0, limit);
}

// ---------- Sign-ups, designs, clicks ----------

export function countSignups(rows: readonly SignupDay[], period: Period): number {
  return total(within(rows, period).map((row) => row.signups));
}

export function countDesigns(rows: readonly DesignDay[], period: Period): number {
  return total(within(rows, period).map((row) => row.designs));
}

export function countClicks(rows: readonly ClickDay[], period: Period): number {
  return total(within(rows, period).map((row) => row.clicks));
}

export type Counted = { name: string; count: number };

function count(pairs: readonly [string, number][]): Counted[] {
  const sums = new Map<string, number>();
  for (const [name, value] of pairs) {
    sums.set(name, (sums.get(name) ?? 0) + value);
  }
  return [...sums]
    .map(([name, value]) => ({ name, count: value }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
}

/** Clicks by retailer, most first. Links without a retailer's name are listed under "". */
export function clicksByRetailer(rows: readonly ClickDay[], period: Period): Counted[] {
  return count(within(rows, period).map((row) => [row.retailer ?? "", row.clicks]));
}

/**
 * Clicks by design, most first. A saved design is named by its id; a click
 * from an example design by "example/<slug>"; anything else is under "".
 */
export function clicksByDesign(rows: readonly ClickDay[], period: Period, limit = 10): Counted[] {
  return count(
    within(rows, period).map((row) => {
      const example = /^example\/([a-z0-9-]+)\//.exec(row.productId ?? "");
      return [row.designId ?? (example ? `example/${example[1]}` : ""), row.clicks];
    }),
  ).slice(0, limit);
}

export function clicksSeries(rows: readonly ClickDay[], period: Period): { day: string; clicks: number }[] {
  const days = within(rows, period);
  return daysOf(period).map((day) => ({
    day,
    clicks: total(days.filter((row) => row.day === day).map((row) => row.clicks)),
  }));
}

// ---------- Revenue and orders ----------

function paidIn(payment: Payment, period: Period): boolean {
  return payment.paidAt !== null && inPeriod(payment.paidAt.slice(0, 10), period);
}

/** What was paid in a period, one total per currency. Never one sum. */
export function revenueByCurrency(payments: readonly Payment[], period: Period): Money[] {
  return sumByCurrency(payments.filter((payment) => paidIn(payment, period)));
}

export function countPayments(payments: readonly Payment[], period: Period): number {
  return payments.filter((payment) => paidIn(payment, period)).length;
}

export function isActive(subscription: Subscription): boolean {
  return subscription.status === "active" || subscription.status === "trialing";
}

/**
 * Monthly recurring revenue: the monthly amounts of the subscriptions that
 * are active now, one total per currency.
 */
export function monthlyRecurring(subscriptions: readonly Subscription[]): Money[] {
  return sumByCurrency(subscriptions.filter((subscription) => subscription.status === "active"));
}

export function activeSubscriptions(subscriptions: readonly Subscription[]): number {
  return subscriptions.filter(isActive).length;
}

function orderedIn(order: AffiliateOrder, period: Period): boolean {
  return order.orderedAt !== null && inPeriod(order.orderedAt.slice(0, 10), period);
}

export type OrderTotals = { orders: number; sales: Money[]; commission: Money[] };

/** Confirmed orders of a period: how many, what was bought and the commission, per currency. */
export function orderTotals(orders: readonly AffiliateOrder[], period: Period): OrderTotals {
  const inRange = orders.filter((order) => orderedIn(order, period));
  return {
    orders: inRange.length,
    sales: sumByCurrency(inRange),
    commission: sumByCurrency(inRange.map((order) => ({ amount: order.commission, currency: order.currency }))),
  };
}
