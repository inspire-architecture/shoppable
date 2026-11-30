import type { SupabaseClient } from "@supabase/supabase-js";
import { bounds, type Period } from "./range";
import type {
  AdminDesign,
  AdminSource,
  AdminUser,
  AffiliateOrder,
  Payment,
  Subscription,
  UserSortKey,
} from "./source";

// The admin panel's figures from the Supabase project. `service` is the
// client with the service-role key: the event and billing tables and the
// admin views are closed to every other role. Nothing here decides who may
// look; src/admin/queries.ts has checked that before any of this is called.
//
// Errors thrown here carry a fixed message; a database message is never
// passed on.

/** The API returns at most this many rows per request. */
const PAGE_SIZE = 1000;
/** A range that needs more pages than this is refused rather than shown in part. */
const MAX_PAGES = 100;

type Row = Record<string, unknown>;
type Answer = { data: unknown; error: unknown };
type Query = PromiseLike<Answer> & {
  order(column: string, options?: { ascending?: boolean }): Query;
  range(from: number, to: number): Query;
};

function num(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function day(value: unknown): string {
  return String(value ?? "").slice(0, 10);
}

function iso(value: unknown): string | null {
  const raw = text(value);
  const time = raw === null ? Number.NaN : Date.parse(raw);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

const USER_COLUMNS = "user_id, email, joined_at, display_name, market, designs, cost_usd, plan, plan_status";
const DESIGN_COLUMNS = "id, user_id, tool_slug, title, total, currency, stored, created_at";

const USER_SORT_COLUMN: Record<UserSortKey, string> = {
  email: "email",
  joined: "joined_at",
  designs: "designs",
  cost: "cost_usd",
  plan: "plan",
};

function toUser(row: Row): AdminUser {
  return {
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    joinedAt: iso(row.joined_at) ?? "",
    displayName: text(row.display_name),
    market: text(row.market),
    designs: num(row.designs),
    costUsd: num(row.cost_usd),
    plan: text(row.plan),
    planStatus: text(row.plan_status),
  };
}

function toDesign(row: Row): AdminDesign {
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    toolSlug: String(row.tool_slug ?? ""),
    title: text(row.title),
    total: numOrNull(row.total),
    currency: text(row.currency),
    stored: row.stored !== false,
    createdAt: iso(row.created_at) ?? "",
  };
}

export function supabaseAdminSource(service: SupabaseClient): AdminSource {
  /** Every row of a query, fetched a page at a time in a fixed order. */
  async function all(what: string, make: () => Query, orderBy: string[]): Promise<Row[]> {
    const rows: Row[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      let query = make();
      for (const column of orderBy) {
        query = query.order(column, { ascending: true });
      }
      const { data, error } = await query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (error || !Array.isArray(data)) {
        throw new Error(`The ${what} could not be read`);
      }
      rows.push(...(data as Row[]));
      if (data.length < PAGE_SIZE) {
        return rows;
      }
    }
    throw new Error(`The ${what} are too many to show for this range`);
  }

  /** The rows of a daily view for a period. */
  function daily(view: string, columns: string, period: Period, orderBy: string[]): Promise<Row[]> {
    return all(
      `figures of ${view}`,
      () =>
        service.from(view).select(columns).gte("day", period.from).lte("day", period.to) as unknown as Query,
      ["day", ...orderBy],
    );
  }

  return {
    async dailyTraffic(period) {
      const rows = await daily("admin_daily_traffic", "day, views, visitors", period, []);
      return rows.map((row) => ({ day: day(row.day), views: num(row.views), visitors: num(row.visitors) }));
    },

    async dailyPages(period) {
      const rows = await daily("admin_daily_pages", "day, path, views", period, ["path"]);
      return rows.map((row) => ({ day: day(row.day), path: String(row.path ?? ""), views: num(row.views) }));
    },

    async dailyReferrers(period) {
      const rows = await daily("admin_daily_referrers", "day, referrer_host, views", period, ["referrer_host"]);
      return rows.map((row) => ({
        day: day(row.day),
        referrerHost: String(row.referrer_host ?? ""),
        views: num(row.views),
      }));
    },

    async dailyCountries(period) {
      const rows = await daily("admin_daily_countries", "day, country, views", period, ["country"]);
      return rows.map((row) => ({ day: day(row.day), country: text(row.country), views: num(row.views) }));
    },

    async dailyUsage(period) {
      const rows = await daily(
        "admin_daily_usage",
        "day, tool_slug, kind, model, events, input_tokens, output_tokens, cost_usd, unpriced",
        period,
        ["tool_slug", "kind", "model"],
      );
      return rows.map((row) => ({
        day: day(row.day),
        toolSlug: text(row.tool_slug),
        kind: String(row.kind ?? ""),
        model: text(row.model),
        events: num(row.events),
        inputTokens: num(row.input_tokens),
        outputTokens: num(row.output_tokens),
        costUsd: num(row.cost_usd),
        unpriced: num(row.unpriced),
      }));
    },

    async dailyUserUsage(period) {
      const rows = await daily("admin_daily_user_usage", "day, user_id, events, renders, cost_usd", period, [
        "user_id",
      ]);
      return rows.map((row) => ({
        day: day(row.day),
        userId: text(row.user_id),
        events: num(row.events),
        renders: num(row.renders),
        costUsd: num(row.cost_usd),
      }));
    },

    async dailySignups(period) {
      const rows = await daily("admin_daily_signups", "day, signups", period, []);
      return rows.map((row) => ({ day: day(row.day), signups: num(row.signups) }));
    },

    async dailyDesigns(period) {
      const rows = await daily("admin_daily_designs", "day, tool_slug, designs", period, ["tool_slug"]);
      return rows.map((row) => ({ day: day(row.day), toolSlug: text(row.tool_slug), designs: num(row.designs) }));
    },

    async dailyClicks(period) {
      const rows = await daily("admin_daily_clicks", "day, retailer, design_id, product_id, clicks", period, [
        "retailer",
        "design_id",
        "product_id",
      ]);
      return rows.map((row) => ({
        day: day(row.day),
        retailer: text(row.retailer),
        designId: text(row.design_id),
        productId: text(row.product_id),
        clicks: num(row.clicks),
      }));
    },

    async payments(period) {
      const { from, to } = bounds(period);
      const rows = await all(
        "payments",
        () =>
          service
            .from("payments")
            .select("id, user_id, provider_ref, amount, currency, paid_at")
            .gte("paid_at", from)
            .lt("paid_at", to) as unknown as Query,
        ["paid_at", "id"],
      );
      return rows
        .map(
          (row): Payment => ({
            id: String(row.id ?? ""),
            userId: text(row.user_id),
            providerRef: text(row.provider_ref),
            amount: numOrNull(row.amount),
            currency: text(row.currency),
            paidAt: iso(row.paid_at),
          }),
        )
        .reverse();
    },

    async subscriptions() {
      const rows = await all(
        "subscriptions",
        () =>
          service
            .from("subscriptions")
            .select("user_id, plan, status, amount, currency, current_period_end") as unknown as Query,
        ["user_id"],
      );
      return rows.map(
        (row): Subscription => ({
          userId: String(row.user_id ?? ""),
          plan: text(row.plan),
          status: text(row.status),
          amount: numOrNull(row.amount),
          currency: text(row.currency),
          currentPeriodEnd: iso(row.current_period_end),
        }),
      );
    },

    async affiliateOrders(period) {
      const { from, to } = bounds(period);
      const rows = await all(
        "orders",
        () =>
          service
            .from("affiliate_orders")
            .select("id, network, order_ref, amount, commission, currency, status, ordered_at")
            .gte("ordered_at", from)
            .lt("ordered_at", to) as unknown as Query,
        ["ordered_at", "id"],
      );
      return rows
        .map(
          (row): AffiliateOrder => ({
            id: String(row.id ?? ""),
            network: text(row.network),
            orderRef: text(row.order_ref),
            amount: numOrNull(row.amount),
            commission: numOrNull(row.commission),
            currency: text(row.currency),
            status: text(row.status),
            orderedAt: iso(row.ordered_at),
          }),
        )
        .reverse();
    },

    async users({ offset, limit, sort }) {
      const { data, error, count } = await service
        .from("admin_user_totals")
        .select(USER_COLUMNS, { count: "exact" })
        .order(USER_SORT_COLUMN[sort.key], { ascending: sort.dir === "asc" })
        .order("user_id", { ascending: true })
        .range(offset, offset + limit - 1);
      if (error || !Array.isArray(data) || typeof count !== "number") {
        throw new Error("The users could not be read");
      }
      return { rows: (data as Row[]).map(toUser), total: count };
    },

    async usersByIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      const { data, error } = await service.from("admin_user_totals").select(USER_COLUMNS).in("user_id", ids);
      if (error || !Array.isArray(data)) {
        throw new Error("The users could not be read");
      }
      return (data as Row[]).map(toUser);
    },

    async designsByIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      const { data, error } = await service.from("designs").select(DESIGN_COLUMNS).in("id", ids);
      if (error || !Array.isArray(data)) {
        throw new Error("The designs could not be read");
      }
      return (data as Row[]).map(toDesign);
    },

    async designsOfUser(userId, limit) {
      const { data, error } = await service
        .from("designs")
        .select(DESIGN_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error || !Array.isArray(data)) {
        throw new Error("The designs could not be read");
      }
      return (data as Row[]).map(toDesign);
    },
  };
}
