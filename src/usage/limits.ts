import "server-only";
import type { LimitReason } from "@/agent/events";
import { describeFailure } from "@/agent/log";
import { isAdmin } from "@/auth/admin";
import type { Session } from "@/auth/session";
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

const messages: Record<LimitReason, string> = {
  quota:
    "You have used this month's free designs, so no new picture was made. The count starts again on the first of next month.",
  // Neither says why, and neither gives a figure.
  paused: "The tools are paused for today. Please come back tomorrow.",
  unavailable: "The tools cannot be used right now. Please try again a little later.",
};

/** What a user is told when a limit stops a request. */
export function limitMessage(reason: LimitReason): string {
  return messages[reason];
}
