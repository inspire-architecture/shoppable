import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import "server-only";
import type { LimitReason } from "@/agent/events";
import { describeFailure } from "@/agent/log";
import { isAdmin } from "@/auth/admin";
import type { Session } from "@/auth/session";
import type { BillingSource } from "@/billing/source";
import { getUsageSource } from "./current-source";
import type { UsageSource } from "./source";

// The two limits on what the tools may spend: each user's free designs in a
// calendar month, and the cost of everybody's use in one day. Both are read
// from the recorded usage. Administrators are exempt from both.

type Env = Record<string, string | undefined>;

/** The free allowance of designs a month: FREE_DESIGNS_PER_MONTH, 3 by default. */
export function freeDesignsPerMonth(env: Env = process.env): number {
  const raw = env.FREE_DESIGNS_PER_MONTH?.trim() ?? "";
  return /^\d{1,6}$/.test(raw) ? Number(raw) : 3;
}

/** The day's ceiling in US dollars: DAILY_SPEND_CAP_USD, 20 by default. */
export function dailySpendCapUsd(env: Env = process.env): number {
  const raw = env.DAILY_SPEND_CAP_USD?.trim() ?? "";
  return /^\d{1,7}(?:\.\d{1,6})?$/.test(raw) ? Number(raw) : 20;
}

export type Allowance = { used: number; limit: number };

export type LimitVerdict =
  | { allowed: true; /** True for an administrator: no limit applies. */ exempt: boolean; designs: Allowance | null }
  | { allowed: false; reason: LimitReason; designs: Allowance | null };

export type LimitDeps = {
  /** Where usage is recorded. Null means there is nowhere to read it from. */
  source?: UsageSource | null;
  /** The paid project the picture is for, with the room it is in. */
  project?: { id: string; room: string };
  /** The paid projects; null while payments are off. */
  billing?: BillingSource | null;
  now?: () => Date;
  env?: Env;
};

function monthStart(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/**
 * Whether the tools may spend money for this user right now. Call it before
 * the model is called, and again before every image request.
 *
 * A user who has used the month's free designs gets "quota"; once the day's
 * recorded cost has reached the cap everyone gets "paused"; and when the
 * count cannot be read the answer is "unavailable": without the figures
 * nothing is spent. An administrator is always allowed, and the store is not
 * even asked.
 */
export async function checkLimits(session: Session, deps: LimitDeps = {}): Promise<LimitVerdict> {
  if (deps.project !== undefined) {
    return checkProjectLimits(session, deps.project, deps);
  }
  if (isAdmin(session)) {
    return { allowed: true, exempt: true, designs: null };
  }

  const now = deps.now?.() ?? new Date();
  let used: number;
  let spent: number;
  try {
    const source = deps.source === undefined ? await getUsageSource() : deps.source;
    if (source === null) {
      return { allowed: false, reason: "unavailable", designs: null };
    }
    [used, spent] = await Promise.all([
      source.countRenders(session.userId, monthStart(now)),
      source.spendSince(now.toISOString().slice(0, 10)),
    ]);
  } catch (error) {
    console.error(`[usage] the limits could not be read: ${describeFailure(error)}`);
    return { allowed: false, reason: "unavailable", designs: null };
  }

  const designs = { used, limit: freeDesignsPerMonth(deps.env) };
  if (used >= designs.limit) {
    return { allowed: false, reason: "quota", designs };
  }
  if (spent >= dailySpendCapUsd(deps.env)) {
    return { allowed: false, reason: "paused", designs };
  }
  return { allowed: true, exempt: false, designs };
}

const PROJECT_REASONS = {
  "used-up": "project-used-up",
  rooms: "project-rooms",
} as const satisfies Record<string, LimitReason>;

/**
 * A picture for a paid project: the project's own rights replace the monthly
 * allowance, for administrators too. The day's spending cap still applies.
 */
async function checkProjectLimits(
  session: Session,
  project: { id: string; room: string },
  deps: LimitDeps,
): Promise<LimitVerdict> {
  const billing = deps.billing ?? null;
  if (billing === null) {
    return { allowed: false, reason: "project-unavailable", designs: null };
  }
  const now = deps.now?.() ?? new Date();
  let spent: number;
  try {
    const result = await billing.checkProject(session.userId, project.id, project.room);
    if (result !== "ok") {
      return {
        allowed: false,
        reason: result === "used-up" || result === "rooms" ? PROJECT_REASONS[result] : "project-unavailable",
        designs: null,
      };
    }
    const source = deps.source === undefined ? await getUsageSource() : deps.source;
    if (source === null) {
      return { allowed: false, reason: "unavailable", designs: null };
    }
    spent = await source.spendSince(now.toISOString().slice(0, 10));
  } catch (error) {
    console.error(`[usage] the limits could not be read: ${describeFailure(error)}`);
    return { allowed: false, reason: "unavailable", designs: null };
  }
  if (spent >= dailySpendCapUsd(deps.env)) {
    return { allowed: false, reason: "paused", designs: null };
  }
  return { allowed: true, exempt: false, designs: null };
}

/**
 * How many pictures were made for the user since the first of this month
 * (UTC): the figure the free allowance is counted against. Throws when it
 * cannot be read.
 */
export async function rendersThisMonth(userId: string, deps: LimitDeps = {}): Promise<number> {
  const source = deps.source === undefined ? await getUsageSource() : deps.source;
  if (source === null) {
    throw new Error("Usage is not recorded on this site");
  }
  return source.countRenders(userId, monthStart(deps.now?.() ?? new Date()));
}

/** What a user is told when a limit stops a request, in the language of the page that asked. */
export function limitMessage(reason: LimitReason, locale: Locale = "en"): string {
  return getDictionary(locale).agent.limits[reason];
}
