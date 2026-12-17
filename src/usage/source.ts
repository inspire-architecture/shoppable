import type { LimitReason } from "@/agent/events";

// The event rows of the site: what the tools cost, which pages were viewed and
// which retailer links were followed. This file has no server code in it.

/** "project-render" is a picture made with a paid project: it costs, but is not a free design. */
export type UsageKind = "model" | "render" | "project-render" | "upload";

/** One row of `usage_events`. */
export type UsageEvent = {
  userId: string | null;
  toolSlug: string | null;
  kind: UsageKind;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  /** US dollars. Null when the model has no price in the table. */
  costUsd: number | null;
  /** ISO timestamp. */
  createdAt: string;
};

/** One row of `page_views`. There is no IP address in it, and never will be. */
export type PageView = {
  path: string;
  referrerHost: string | null;
  country: string | null;
  /** Changes every day. Null when no salt is configured. */
  visitorHash: string | null;
  /** The UTC day, YYYY-MM-DD. */
  day: string;
  createdAt: string;
};

/** Where a link of a shopping list leads, as it is stored on the server. */
export type LinkTarget = {
  url: string;
  designId: string | null;
  productId: string | null;
  retailer: string | null;
};

/** One row of `link_clicks`. */
export type LinkClick = LinkTarget & { userId: string | null; createdAt: string };

/**
 * Where the event rows live. The Supabase project implements it with the
 * service role (supabase-source.ts), which is the only role that may touch
 * these tables; the tests and the development fake keep them in memory.
 *
 * The two reads throw when the store cannot be reached, so that the caller
 * can refuse instead of guessing. The writes throw too; their callers decide
 * that a lost row must not cost the visitor anything.
 */
export interface UsageSource {
  /** How many pictures were made for the user at or after `since` (ISO). */
  countRenders(userId: string, since: string): Promise<number>;
  /** The recorded cost in US dollars of all usage at or after the UTC day `day` (YYYY-MM-DD). */
  spendSince(day: string): Promise<number>;
  insertUsage(event: UsageEvent): Promise<void>;
  insertPageView(view: PageView): Promise<void>;
  /** The stored link of one item of a saved design, by the item's id. */
  findItemLink(itemId: string): Promise<LinkTarget | null>;
  insertClick(click: LinkClick): Promise<void>;
}

export type { LimitReason };
