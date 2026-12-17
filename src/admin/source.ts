import type { Period } from "./range";

// What the admin panel reads. Everything that can grow with the site's use
// arrives already grouped by UTC day (the admin_daily_* views of the
// database), so a long range is a few hundred rows; the panel adds them up.
// The billing tables are small and are read as they are. This file has no
// server code in it.

export type TrafficDay = { day: string; views: number; visitors: number };
export type PageDay = { day: string; path: string; views: number };
export type ReferrerDay = { day: string; referrerHost: string; views: number };
export type CountryDay = { day: string; country: string | null; views: number };

export type UsageDay = {
  day: string;
  toolSlug: string | null;
  kind: string;
  model: string | null;
  events: number;
  inputTokens: number;
  outputTokens: number;
  /** US dollars. Rows without a price count as 0 here and are counted in `unpriced`. */
  costUsd: number;
  /** Model turns whose model has no price in the price table. */
  unpriced: number;
};

export type UserUsageDay = {
  day: string;
  userId: string | null;
  events: number;
  renders: number;
  costUsd: number;
};

export type SignupDay = { day: string; signups: number };
export type DesignDay = { day: string; toolSlug: string | null; designs: number };

export type ClickDay = {
  day: string;
  retailer: string | null;
  designId: string | null;
  productId: string | null;
  clicks: number;
};

export type Payment = {
  id: string;
  userId: string | null;
  providerRef: string | null;
  amount: number | null;
  currency: string | null;
  /** ISO timestamp. */
  paidAt: string | null;
};

export type Subscription = {
  userId: string;
  plan: string | null;
  status: string | null;
  /** What the plan costs for one month. */
  amount: number | null;
  currency: string | null;
  currentPeriodEnd: string | null;
};

export type AffiliateOrder = {
  id: string;
  network: string | null;
  orderRef: string | null;
  amount: number | null;
  commission: number | null;
  currency: string | null;
  status: string | null;
  orderedAt: string | null;
};

export type AdminUser = {
  userId: string;
  email: string;
  /** ISO timestamp. */
  joinedAt: string;
  displayName: string | null;
  market: string | null;
  designs: number;
  costUsd: number;
  plan: string | null;
  planStatus: string | null;
};

export type AdminDesign = {
  id: string;
  userId: string;
  toolSlug: string;
  title: string | null;
  total: number | null;
  currency: string | null;
  stored: boolean;
  createdAt: string;
};

export const USER_SORT_KEYS = ["email", "joined", "designs", "cost", "plan"] as const;
export type UserSortKey = (typeof USER_SORT_KEYS)[number];
export type UserSort = { key: UserSortKey; dir: "asc" | "desc" };

/**
 * Where the admin panel's figures come from: the Supabase project, read with
 * the service role (supabase-source.ts), or made-up figures in development
 * (dev-source.ts). `src/admin/queries.ts` is the only caller, and it checks
 * that the session is an administrator's before every call.
 *
 * Every method throws when the figures cannot be read; nothing is ever
 * answered with a guess or with zeros that might be wrong.
 */
export interface AdminSource {
  dailyTraffic(period: Period): Promise<TrafficDay[]>;
  dailyPages(period: Period): Promise<PageDay[]>;
  dailyReferrers(period: Period): Promise<ReferrerDay[]>;
  dailyCountries(period: Period): Promise<CountryDay[]>;
  dailyUsage(period: Period): Promise<UsageDay[]>;
  dailyUserUsage(period: Period): Promise<UserUsageDay[]>;
  dailySignups(period: Period): Promise<SignupDay[]>;
  dailyDesigns(period: Period): Promise<DesignDay[]>;
  dailyClicks(period: Period): Promise<ClickDay[]>;
  /** Payments made in the period, newest first. */
  payments(period: Period): Promise<Payment[]>;
  /** Every subscription, whatever its status. */
  subscriptions(): Promise<Subscription[]>;
  /** Orders a network confirmed in the period, newest first. */
  affiliateOrders(period: Period): Promise<AffiliateOrder[]>;
  users(page: { offset: number; limit: number; sort: UserSort }): Promise<{ rows: AdminUser[]; total: number }>;
  usersByIds(ids: string[]): Promise<AdminUser[]>;
  designsByIds(ids: string[]): Promise<AdminDesign[]>;
  /** A user's designs, newest first. */
  designsOfUser(userId: string, limit: number): Promise<AdminDesign[]>;
}
