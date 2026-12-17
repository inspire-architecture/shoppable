// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { isAdmin } from "@/auth/admin";
import type { Session } from "@/auth/session";
import { checkLimits, dailySpendCapUsd, freeDesignsPerMonth, limitMessage, rendersThisMonth } from "./limits";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "./memory-source";
import type { UsageEvent } from "./source";

vi.mock("@/auth/admin", () => ({ isAdmin: vi.fn() }));
vi.mock("./current-source", () => ({ getUsageSource: vi.fn(async () => null) }));

const SAM: Session = { userId: "user-sam", email: "sam@example.com", emailConfirmed: true, name: null };
const NOW = new Date("2026-11-30T15:00:00.000Z");
const now = () => NOW;

function render(at: string, userId = SAM.userId): UsageEvent {
  return {
    userId,
    toolSlug: "interior-design",
    kind: "render",
    model: null,
    inputTokens: null,
    outputTokens: null,
    costUsd: 0.03,
    createdAt: at,
  };
}

function turn(at: string, costUsd: number | null, userId = "someone-else"): UsageEvent {
  return {
    userId,
    toolSlug: "interior-design",
    kind: "model",
    model: "a-model",
    inputTokens: 1000,
    outputTokens: 100,
    costUsd,
    createdAt: at,
  };
}

let state: UsageMemory;
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  state = emptyUsageMemory();
  vi.mocked(isAdmin).mockReset().mockReturnValue(false);
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logged.mockRestore();
});

function check(env: Record<string, string | undefined> = {}) {
  return checkLimits(SAM, { source: memoryUsageSource(state), now, env });
}

describe("checkLimits", () => {
  it("allows a user with free designs left and says how many are used", async () => {
    state.usage.push(render("2026-11-03T10:00:00.000Z"), render("2026-11-29T23:59:59.000Z"));

    expect(await check()).toEqual({ allowed: true, exempt: false, designs: { used: 2, limit: 3 } });
  });

  // Review Focus 4
  it("refuses the fourth design of a calendar month", async () => {
    state.usage.push(
      render("2026-11-01T00:00:00.000Z"),
      render("2026-11-15T10:00:00.000Z"),
      render("2026-11-30T14:59:00.000Z"),
    );

    expect(await check()).toEqual({ allowed: false, reason: "quota", designs: { used: 3, limit: 3 } });
  });

  it("counts renders only: of this user, of this UTC month, and not model turns", async () => {
    state.usage.push(
      render("2026-10-31T23:59:59.999Z"),
      render("2026-10-12T10:00:00.000Z"),
      render("2026-11-02T10:00:00.000Z", "another-user"),
      render("2026-11-02T10:00:00.000Z", "another-user"),
      render("2026-11-02T10:00:00.000Z", "another-user"),
      turn("2026-11-05T10:00:00.000Z", 0.01, SAM.userId),
      render("2026-11-20T10:00:00.000Z"),
    );

    expect(await check()).toEqual({ allowed: true, exempt: false, designs: { used: 1, limit: 3 } });
  });

  it("takes the allowance from FREE_DESIGNS_PER_MONTH", async () => {
    state.usage.push(render("2026-11-03T10:00:00.000Z"));

    expect(await check({ FREE_DESIGNS_PER_MONTH: "1" })).toMatchObject({ allowed: false, reason: "quota" });
    expect(await check({ FREE_DESIGNS_PER_MONTH: "5" })).toMatchObject({
      allowed: true,
      designs: { used: 1, limit: 5 },
    });
  });

  // Review Focus 5
  it("refuses everyone once today's recorded cost has reached the cap", async () => {
    state.usage.push(turn("2026-11-30T00:00:00.000Z", 12.5), turn("2026-11-30T09:00:00.000Z", 7.5));

    expect(await check()).toEqual({ allowed: false, reason: "paused", designs: { used: 0, limit: 3 } });
  });

  it("counts today's cost only (UTC), of every user, renders included, and skips unpriced rows", async () => {
    state.usage.push(
      turn("2026-11-29T23:59:59.999Z", 500),
      turn("2026-11-30T01:00:00.000Z", 19.9),
      turn("2026-11-30T02:00:00.000Z", null),
      render("2026-11-30T03:00:00.000Z", "another-user"),
    );

    expect(await check()).toMatchObject({ allowed: true });
    state.usage.push(render("2026-11-30T04:00:00.000Z", "another-user"));
    state.usage.push(turn("2026-11-30T05:00:00.000Z", 0.04));
    expect(await check()).toMatchObject({ allowed: false, reason: "paused" });
  });

  it("takes the cap from DAILY_SPEND_CAP_USD", async () => {
    state.usage.push(turn("2026-11-30T01:00:00.000Z", 3));

    expect(await check({ DAILY_SPEND_CAP_USD: "2.5" })).toMatchObject({ allowed: false, reason: "paused" });
    expect(await check({ DAILY_SPEND_CAP_USD: "3.01" })).toMatchObject({ allowed: true });
  });

  it("names the quota, not the pause, when both apply", async () => {
    state.usage.push(
      render("2026-11-01T00:00:00.000Z"),
      render("2026-11-02T00:00:00.000Z"),
      render("2026-11-03T00:00:00.000Z"),
      turn("2026-11-30T01:00:00.000Z", 99),
    );

    expect(await check()).toMatchObject({ allowed: false, reason: "quota" });
  });

  it("fails closed when the usage store cannot be reached, and logs no detail of it", async () => {
    state.down = true;

    expect(await check()).toEqual({ allowed: false, reason: "unavailable", designs: null });
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it("fails closed when there is no usage store at all", async () => {
    expect(await checkLimits(SAM, { source: null, now })).toEqual({
      allowed: false,
      reason: "unavailable",
      designs: null,
    });
    // The default source of this test file is "none".
    expect(await checkLimits(SAM, { now })).toMatchObject({ allowed: false, reason: "unavailable" });
  });

  it("exempts an admin from both limits, without reading the store", async () => {
    vi.mocked(isAdmin).mockReturnValue(true);
    state.usage.push(
      render("2026-11-01T00:00:00.000Z"),
      render("2026-11-02T00:00:00.000Z"),
      render("2026-11-03T00:00:00.000Z"),
      turn("2026-11-30T01:00:00.000Z", 99),
    );
    const source = memoryUsageSource(state);
    const countRenders = vi.spyOn(source, "countRenders");
    const spendSince = vi.spyOn(source, "spendSince");

    expect(await checkLimits(SAM, { source, now })).toEqual({ allowed: true, exempt: true, designs: null });
    expect(countRenders).not.toHaveBeenCalled();
    expect(spendSince).not.toHaveBeenCalled();
    expect(isAdmin).toHaveBeenCalledWith(SAM);
  });

  it("lets an admin work while the store cannot be reached", async () => {
    vi.mocked(isAdmin).mockReturnValue(true);
    state.down = true;

    expect(await check()).toMatchObject({ allowed: true, exempt: true });
  });
});

describe("rendersThisMonth", () => {
  it("is the number of pictures made for the user since the first of the month (UTC)", async () => {
    state.usage.push(render("2026-10-31T23:00:00.000Z"), render("2026-11-01T00:00:00.000Z"));

    expect(await rendersThisMonth(SAM.userId, { source: memoryUsageSource(state), now })).toBe(1);
  });

  it("throws when the count cannot be read", async () => {
    state.down = true;
    await expect(rendersThisMonth(SAM.userId, { source: memoryUsageSource(state), now })).rejects.toThrow();
    await expect(rendersThisMonth(SAM.userId, { source: null, now })).rejects.toThrow();
  });
});

describe("freeDesignsPerMonth", () => {
  it("is 3 unless FREE_DESIGNS_PER_MONTH is a whole number of 0 or more", () => {
    expect(freeDesignsPerMonth({})).toBe(3);
    expect(freeDesignsPerMonth({ FREE_DESIGNS_PER_MONTH: "5" })).toBe(5);
    expect(freeDesignsPerMonth({ FREE_DESIGNS_PER_MONTH: "0" })).toBe(0);
    for (const value of ["", "abc", "-1", "2.5", "1e3", " "]) {
      expect(freeDesignsPerMonth({ FREE_DESIGNS_PER_MONTH: value }), value).toBe(3);
    }
  });
});

describe("dailySpendCapUsd", () => {
  it("is 20 unless DAILY_SPEND_CAP_USD is a plain amount", () => {
    expect(dailySpendCapUsd({})).toBe(20);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: "" })).toBe(20);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: "lots" })).toBe(20);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: "-5" })).toBe(20);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: "1e9" })).toBe(20);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: " 7.50 " })).toBe(7.5);
    expect(dailySpendCapUsd({ DAILY_SPEND_CAP_USD: "0" })).toBe(0);
  });
});

describe("limitMessage", () => {
  it("is clear about the quota", () => {
    expect(limitMessage("quota")).toMatch(/free designs/);
    expect(limitMessage("quota")).toMatch(/first of next month/);
  });

  it("reveals no figure and no reason for the pause or the outage", () => {
    for (const reason of ["paused", "unavailable"] as const) {
      const message = limitMessage(reason);
      expect(message).not.toMatch(/\d/);
      expect(message).not.toMatch(/\$|cost|spend|cap|budget|limit|database|store/i);
    }
  });
});

describe("checkLimits with a paid project", () => {
  const PROJECT = { id: "33333333-3333-4333-8333-333333333333", room: "Room 1" };

  function billingWith(result: "ok" | "used-up" | "rooms" | "unavailable") {
    const calls: unknown[] = [];
    const billing = {
      checkProject: async (...args: unknown[]) => {
        calls.push(args);
        return result;
      },
    } as unknown as import("@/billing/source").BillingSource;
    return { billing, calls };
  }

  function full() {
    state.usage.push(
      render("2026-11-01T00:00:00.000Z"),
      render("2026-11-02T00:00:00.000Z"),
      render("2026-11-03T00:00:00.000Z"),
    );
  }

  it("skips the monthly allowance for a project with rights left", async () => {
    full();
    const { billing, calls } = billingWith("ok");
    const verdict = await checkLimits(SAM, { source: memoryUsageSource(state), now, project: PROJECT, billing });
    expect(verdict).toMatchObject({ allowed: true });
    expect(calls).toEqual([[SAM.userId, PROJECT.id, PROJECT.room]]);
  });

  it("names why the project cannot be used", async () => {
    for (const [result, reason] of [
      ["used-up", "project-used-up"],
      ["rooms", "project-rooms"],
      ["unavailable", "project-unavailable"],
    ] as const) {
      const { billing } = billingWith(result);
      expect(await checkLimits(SAM, { source: memoryUsageSource(state), now, project: PROJECT, billing })).toMatchObject({
        allowed: false,
        reason,
      });
    }
  });

  it("refuses a project while payments are off", async () => {
    expect(
      await checkLimits(SAM, { source: memoryUsageSource(state), now, project: PROJECT, billing: null }),
    ).toMatchObject({ allowed: false, reason: "project-unavailable" });
  });

  it("still applies the day's cap to a project", async () => {
    state.usage.push(turn("2026-11-30T09:00:00.000Z", 25));
    const { billing } = billingWith("ok");
    expect(await checkLimits(SAM, { source: memoryUsageSource(state), now, project: PROJECT, billing })).toMatchObject({
      allowed: false,
      reason: "paused",
    });
  });

  it("applies the project's rules to an administrator too", async () => {
    vi.mocked(isAdmin).mockReturnValue(true);
    const { billing } = billingWith("used-up");
    expect(await checkLimits(SAM, { source: memoryUsageSource(state), now, project: PROJECT, billing })).toMatchObject({
      allowed: false,
      reason: "project-used-up",
    });
  });

  it("has a message for each project reason in both languages", () => {
    for (const reason of ["project-used-up", "project-rooms", "project-unavailable"] as const) {
      expect(limitMessage(reason, "en").length).toBeGreaterThan(10);
      expect(limitMessage(reason, "de")).not.toBe(limitMessage(reason, "en"));
    }
  });
});
