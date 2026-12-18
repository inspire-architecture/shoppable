// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { isAdmin } from "@/auth/admin";
import { getSession, type Session } from "@/auth/session";
import { getUsageSource } from "@/usage/current-source";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "@/usage/memory-source";
import type { UsageEvent } from "@/usage/source";
import { getBillingSource } from "@/billing/current-source";
import type { BillingSource, Project } from "@/billing/source";
import { parseAgentStatus } from "@/agent/status";
import { GET } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/auth/admin", () => ({ isAdmin: vi.fn() }));
vi.mock("@/usage/current-source", () => ({ getUsageSource: vi.fn() }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn(async () => null) }));

const ANTHROPIC = "sk-ant-test-0123456789";
const FAL = "fal-test-key-id:fal-test-key-secret";
const SUPABASE_URL = "https://abcdefgh.supabase.co";
const SERVICE = "service-role-secret-key";
const SAM: Session = { userId: "user-sam", email: "sam@example.com", emailConfirmed: true, name: "Sam" };

function env(values: { anthropic?: string; fal?: string; signIn?: boolean }) {
  vi.stubEnv("ANTHROPIC_API_KEY", values.anthropic);
  vi.stubEnv("FAL_KEY", values.fal);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", values.signIn ? SUPABASE_URL : undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", values.signIn ? "anon-key" : undefined);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", values.signIn ? SERVICE : undefined);
  vi.stubEnv("TOOLS_ACCESS_CODE", undefined);
}

function render(at: string): UsageEvent {
  return {
    userId: SAM.userId,
    toolSlug: "interior-design",
    kind: "render",
    model: null,
    inputTokens: null,
    outputTokens: null,
    costUsd: 0.03,
    createdAt: at,
  };
}

let usage: UsageMemory;
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-11-30T15:00:00.000Z"), toFake: ["Date"] });
  usage = emptyUsageMemory();
  vi.mocked(getSession).mockReset().mockResolvedValue(null);
  vi.mocked(isAdmin).mockReset().mockReturnValue(false);
  vi.mocked(getUsageSource).mockReset().mockResolvedValue(memoryUsageSource(usage));
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  logged.mockRestore();
});

describe("GET /api/agent/status", () => {
  it("reports connected: false unless both keys are set and sign-in is configured", async () => {
    const cases = [
      {},
      { anthropic: ANTHROPIC, signIn: true },
      { fal: FAL, signIn: true },
      { anthropic: "", fal: FAL, signIn: true },
      { anthropic: ANTHROPIC, fal: "   ", signIn: true },
      { anthropic: ANTHROPIC, fal: FAL },
    ];
    for (const values of cases) {
      env(values);
      const response = await GET();
      expect(response.status).toBe(200);
      expect((await response.json()).connected, JSON.stringify(values)).toBe(false);
    }
  });

  it("reports connected: true when both keys are set and sign-in is configured", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    expect((await (await GET()).json()).connected).toBe(true);
  });

  it("is not connected by an access code: that variable is no longer read", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL });
    vi.stubEnv("TOOLS_ACCESS_CODE", "let-me-in-please");
    expect(await (await GET()).json()).toEqual({ connected: false, account: "not-configured", designs: null });
  });

  it("says that sign-in is not configured, so the workspace can say so", async () => {
    env({});
    expect(await (await GET()).json()).toEqual({ connected: false, account: "not-configured", designs: null });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("tells a signed-out visitor only that they are signed out, and reads no usage", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });

    expect(await (await GET()).json()).toEqual({ connected: true, account: "signed-out", designs: null });
    expect(getUsageSource).not.toHaveBeenCalled();
  });

  it("tells a user whose email is not confirmed that it is not", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue({ ...SAM, emailConfirmed: false });

    expect(await (await GET()).json()).toEqual({ connected: true, account: "unconfirmed", designs: null });
  });

  it("tells a signed-in user how many of the month's free designs are used", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);
    usage.usage.push(render("2026-11-03T10:00:00.000Z"), render("2026-10-03T10:00:00.000Z"));

    expect(await (await GET()).json()).toEqual({
      connected: true,
      account: "ok",
      designs: { used: 1, limit: 3 },
    });
  });

  it("says when the month's free designs are used up", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);
    usage.usage.push(
      render("2026-11-03T10:00:00.000Z"),
      render("2026-11-04T10:00:00.000Z"),
      render("2026-11-05T10:00:00.000Z"),
    );

    expect(await (await GET()).json()).toEqual({
      connected: true,
      account: "quota",
      designs: { used: 3, limit: 3 },
    });
  });

  it("says that the tools are paused without any figure of the spending", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.stubEnv("DAILY_SPEND_CAP_USD", "17");
    vi.mocked(getSession).mockResolvedValue(SAM);
    usage.usage.push({ ...render("2026-11-30T10:00:00.000Z"), userId: "other", kind: "model", costUsd: 18.25 });

    const raw = await (await GET()).text();

    expect(JSON.parse(raw)).toEqual({ connected: true, account: "paused", designs: { used: 0, limit: 3 } });
    expect(raw).not.toContain("18");
    expect(raw).not.toContain("17");
  });

  it("says the tools are unavailable when usage cannot be read", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);
    usage.down = true;

    expect(await (await GET()).json()).toEqual({ connected: true, account: "unavailable", designs: null });
  });

  it("gives an admin no allowance: none applies", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);
    vi.mocked(isAdmin).mockReturnValue(true);

    expect(await (await GET()).json()).toEqual({ connected: true, account: "ok", designs: null });
  });

  it("never returns key material, an address or an id", async () => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);

    const response = await GET();
    const body = await response.text();
    const headers = JSON.stringify([...response.headers.entries()]);
    for (const secret of [ANTHROPIC, FAL, SERVICE, SUPABASE_URL, "sk-ant", "fal-test", SAM.email, SAM.userId]) {
      expect(body).not.toContain(secret);
      expect(headers).not.toContain(secret);
    }
    expect(Object.keys(JSON.parse(body))).toEqual(["connected", "account", "designs"]);
  });

  it("is not cached", async () => {
    env({});
    expect((await GET()).headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("GET /api/agent/status with paid projects", () => {
  const project: Project = {
    id: "55555555-5555-4555-8555-555555555555",
    userId: SAM.userId,
    orderId: "o1",
    packageCode: "complete",
    name: "Complete Home",
    designsTotal: 15,
    designsUsed: 4,
    roomsTotal: 5,
    budgetBreakdown: true,
    homeList: true,
    status: "active",
    createdAt: "2026-12-17T00:00:00.000Z",
    rooms: [
      { room: "Hall", chosenDesignId: null },
      { room: "Kitchen", chosenDesignId: null },
    ],
  };

  beforeEach(() => {
    env({ anthropic: ANTHROPIC, fal: FAL, signIn: true });
    vi.mocked(getSession).mockResolvedValue(SAM);
  });
  afterEach(() => vi.mocked(getBillingSource).mockResolvedValue(null));

  it("leaves projects out while payments are off", async () => {
    const body = await (await GET()).json();
    expect(body).not.toHaveProperty("projects");
    expect(parseAgentStatus(body)?.projects).toBeUndefined();
  });

  it("lists the active projects with what is left, and lets a user past the free allowance use them", async () => {
    usage.usage.push(render("2026-11-02T10:00:00.000Z"), render("2026-11-03T10:00:00.000Z"), render("2026-11-04T10:00:00.000Z"));
    const revoked = { ...project, id: "66666666-6666-4666-8666-666666666666", status: "revoked" as const };
    vi.mocked(getBillingSource).mockResolvedValue({ listProjects: async () => [project, revoked] } as unknown as BillingSource);
    const body = await (await GET()).json();
    expect(body.account).toBe("quota");
    expect(body.projects).toEqual([
      { id: project.id, name: "Complete Home", packageCode: "complete", designsLeft: 11, rooms: ["Hall", "Kitchen"], roomsLeft: 3 },
    ]);
    expect(parseAgentStatus(body)?.projects).toEqual(body.projects);
  });
});

