import "server-only";
import { notFound } from "next/navigation";
import { isAdmin } from "@/auth/admin";
import type { Session } from "@/auth/session";
import { isDesignId } from "@/designs/types";
import {
  activeSubscriptions,
  clicksByDesign,
  clicksByRetailer,
  clicksSeries,
  costByModel,
  costByTool,
  costByUser,
  costSeries,
  countClicks,
  countDesigns,
  countPayments,
  countSignups,
  monthlyRecurring,
  orderTotals,
  revenueByCurrency,
  topCountries,
  topPages,
  topReferrers,
  trafficSeries,
  trafficTotals,
  usageTotals,
} from "./aggregate";
import { getAdminSource } from "./current-source";
import type { DateRange, Period } from "./range";
import { type AdminSource, USER_SORT_KEYS, type UserSort } from "./source";

// Everything the admin pages read goes through these functions, and each of
// them checks for itself that the session is an administrator's before it
// touches the data: the check in the layout guards the pages, this guards the
// data, whatever calls it. Anyone else gets the site's 404, exactly as for a
// page that does not exist, and nothing is fetched.

export type QueryDeps = {
  /** Where the figures are read. The Supabase project unless a test passes its own. */
  source?: AdminSource | null;
};

/** The figures cannot be read: the project or its service-role key is not configured. */
export class AdminUnavailable extends Error {
  constructor() {
    super("The admin figures cannot be read on this site");
    this.name = "AdminUnavailable";
  }
}

/**
 * The data source, for an administrator only. Called first in every query.
 * `notFound()` throws, so for anyone else nothing after it runs.
 */
function sourceFor(session: Session | null, deps: QueryDeps): AdminSource {
  if (session === null || !isAdmin(session)) {
    notFound();
  }
  const source = deps.source === undefined ? getAdminSource() : deps.source;
  if (source === null) {
    throw new AdminUnavailable();
  }
  return source;
}

/** A figure of the chosen range beside the same figure of the equal period before it. */
export type Pair<T = number> = { current: T; previous: T };

/** The range and the period before it as one stretch, to read both at once. */
function both(range: DateRange): Period {
  return { from: range.previous.from, to: range.to };
}

function pair<T>(of: (period: Period) => T, range: DateRange): Pair<T> {
  return { current: of(range), previous: of(range.previous) };
}

export async function getOverview(session: Session | null, range: DateRange, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  const span = both(range);
  const [traffic, pages, usage, signups, designs, clicks, payments] = await Promise.all([
    source.dailyTraffic(span),
    source.dailyPages(range),
    source.dailyUsage(span),
    source.dailySignups(span),
    source.dailyDesigns(span),
    source.dailyClicks(span),
    source.payments(span),
  ]);
  const used = pair((period) => usageTotals(usage, period), range);

  return {
    visitors: pair((period) => trafficTotals(traffic, period).visitors, range),
    views: pair((period) => trafficTotals(traffic, period).views, range),
    signups: pair((period) => countSignups(signups, period), range),
    designs: pair((period) => countDesigns(designs, period), range),
    tokens: pair((period) => {
      const totals = usageTotals(usage, period);
      return totals.inputTokens + totals.outputTokens;
    }, range),
    costUsd: { current: used.current.costUsd, previous: used.previous.costUsd },
    unpricedTurns: used.current.unpricedTurns,
    clicks: pair((period) => countClicks(clicks, period), range),
    revenue: pair((period) => revenueByCurrency(payments, period), range),
    series: trafficSeries(traffic, range),
    topPages: topPages(pages, range, 5),
    toolCosts: costByTool(usage, range).slice(0, 5),
  };
}

export async function getTraffic(session: Session | null, range: DateRange, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  const [traffic, pages, referrers, countries] = await Promise.all([
    source.dailyTraffic(both(range)),
    source.dailyPages(range),
    source.dailyReferrers(range),
    source.dailyCountries(range),
  ]);

  return {
    visitors: pair((period) => trafficTotals(traffic, period).visitors, range),
    views: pair((period) => trafficTotals(traffic, period).views, range),
    series: trafficSeries(traffic, range),
    pages: topPages(pages, range, 15),
    referrers: topReferrers(referrers, range, 15),
    countries: topCountries(countries, range, 15),
  };
}

export async function getUsage(session: Session | null, range: DateRange, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  const [usage, userUsage] = await Promise.all([
    source.dailyUsage(both(range)),
    source.dailyUserUsage(range),
  ]);
  const topUsers = costByUser(userUsage, range, 10);
  const known = await source.usersByIds(topUsers.map((user) => user.userId).filter((id) => id !== ""));
  const emails = new Map(known.map((user) => [user.userId, user.email]));

  return {
    totals: pair((period) => usageTotals(usage, period), range),
    series: costSeries(usage, range),
    byTool: costByTool(usage, range),
    byModel: costByModel(usage, range),
    // An address is only ever looked up here, for an administrator.
    byUser: topUsers.map((user) => ({ ...user, email: emails.get(user.userId) ?? null })),
  };
}

export async function getRevenue(session: Session | null, range: DateRange, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  const [payments, subscriptions, usage] = await Promise.all([
    source.payments(both(range)),
    source.subscriptions(),
    source.dailyUsage(both(range)),
  ]);
  const inRange = payments.filter(
    (payment) => payment.paidAt !== null && payment.paidAt.slice(0, 10) >= range.from,
  );
  const ids = [
    ...new Set(
      [...inRange.map((payment) => payment.userId), ...subscriptions.map((subscription) => subscription.userId)].filter(
        (id): id is string => id !== null && id !== "",
      ),
    ),
  ];
  const emails = new Map((await source.usersByIds(ids)).map((user) => [user.userId, user.email]));

  return {
    revenue: pair((period) => revenueByCurrency(payments, period), range),
    paymentCount: pair((period) => countPayments(payments, period), range),
    monthlyRecurring: monthlyRecurring(subscriptions),
    activeSubscriptions: activeSubscriptions(subscriptions),
    /** What the tools cost in the same periods, in US dollars: shown beside revenue, never netted. */
    costUsd: pair((period) => usageTotals(usage, period).costUsd, range),
    payments: inRange.slice(0, 100).map((payment) => ({
      ...payment,
      email: payment.userId === null ? null : (emails.get(payment.userId) ?? null),
    })),
    subscriptions: subscriptions.map((subscription) => ({
      ...subscription,
      email: emails.get(subscription.userId) ?? null,
    })),
  };
}

export async function getOrders(session: Session | null, range: DateRange, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  const [clicks, orders] = await Promise.all([
    source.dailyClicks(both(range)),
    source.affiliateOrders(both(range)),
  ]);
  const byDesign = clicksByDesign(clicks, range, 10);
  const saved = await source.designsByIds(byDesign.map((row) => row.name).filter(isDesignId));
  const titles = new Map(saved.map((design) => [design.id, design]));

  return {
    clicks: pair((period) => countClicks(clicks, period), range),
    series: clicksSeries(clicks, range),
    byRetailer: clicksByRetailer(clicks, range),
    byDesign: byDesign.map((row) => ({
      ...row,
      title: titles.get(row.name)?.title ?? null,
      userId: titles.get(row.name)?.userId ?? null,
    })),
    orders: pair((period) => orderTotals(orders, period), range),
    confirmed: orders.filter((order) => order.orderedAt !== null && order.orderedAt.slice(0, 10) >= range.from),
  };
}

export const USERS_PER_PAGE = 25;

/** The sort a query string asks for: a known column and direction, or newest first. */
export function parseUserSort(query: Record<string, string | string[] | undefined>): UserSort {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const key = one(query.sort);
  const dir = one(query.dir);
  if (!(USER_SORT_KEYS as readonly string[]).includes(key)) {
    return { key: "joined", dir: "desc" };
  }
  return { key: key as UserSort["key"], dir: dir === "asc" ? "asc" : "desc" };
}

export function parsePage(raw: string | string[] | undefined): number {
  const value = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  return /^\d{1,6}$/.test(value) && Number(value) >= 1 ? Number(value) : 1;
}

export async function getUsers(
  session: Session | null,
  input: { page: number; sort: UserSort },
  deps: QueryDeps = {},
) {
  const source = sourceFor(session, deps);
  const page = Math.max(1, Math.floor(input.page) || 1);
  const { rows, total } = await source.users({
    offset: (page - 1) * USERS_PER_PAGE,
    limit: USERS_PER_PAGE,
    sort: input.sort,
  });
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / USERS_PER_PAGE)), perPage: USERS_PER_PAGE };
}

/** One user and their designs, newest first. Null when there is no such user. */
export async function getUserDesigns(session: Session | null, userId: string, deps: QueryDeps = {}) {
  const source = sourceFor(session, deps);
  if (!isDesignId(userId)) {
    return null;
  }
  const [user] = await source.usersByIds([userId]);
  if (!user) {
    return null;
  }
  return { user, designs: await source.designsOfUser(userId, 100) };
}
