// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSession, type Session } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { emptyBillingState, memoryBillingSource, type BillingState } from "@/billing/memory-source";
import type { BillingSource, Project } from "@/billing/source";
import { getDesign } from "@/designs/store";
import { design } from "@/designs/test-helpers";
import { POST as attach } from "./[id]/attach/route";
import { GET as list } from "./[id]/list/route";
import { POST as rooms } from "./[id]/rooms/route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));
vi.mock("@/designs/store", () => ({ getDesign: vi.fn() }));

const SAM: Session = { userId: "11111111-1111-4111-8111-111111111111", email: "s@example.com", emailConfirmed: true, name: null };
const D1 = "d1111111-1111-4111-8111-111111111111";
const D2 = "d2222222-2222-4222-8222-222222222222";

let state: BillingState;
let source: BillingSource;

async function project(code: "basic" | "smart" | "complete", userId = SAM.userId): Promise<Project> {
  const order = await source.createOrder({
    userId,
    customerEmail: "s@example.com",
    packageCode: code,
    currency: "EUR",
    locale: "en",
    amountMinor: code === "basic" ? 490 : code === "smart" ? 990 : 2490,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
  });
  await source.setOrderSession(order.id, `cs_${order.id}`);
  await source.fulfilOrder({ orderId: order.id, sessionId: `cs_${order.id}`, paymentIntent: null, amountMinor: order.amountMinor, currency: "EUR" });
  return (await source.listProjects(userId)).find((p) => p.orderId === order.id)!;
}

beforeEach(() => {
  state = emptyBillingState();
  state.designs.set(D1, { userId: SAM.userId, projectId: null, room: null, preview: true });
  state.designs.set(D2, { userId: SAM.userId, projectId: null, room: null, preview: true });
  source = memoryBillingSource(state);
  vi.mocked(getSession).mockReset().mockResolvedValue(SAM);
  vi.mocked(getBillingSource).mockReset().mockResolvedValue(source);
});

function post(path: string, body: unknown, origin = "http://localhost") {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe("POST /api/projects/[id]/attach", () => {
  it("attaches the user's preview to the project", async () => {
    const p = await project("smart");
    const response = await attach(post(`/api/projects/${p.id}/attach`, { designId: D1, room: " Hall " }), ctx(p.id));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ result: "ok" });
    expect(state.designs.get(D1)).toMatchObject({ projectId: p.id, room: "Hall" });
  });

  it("answers 409 when the project has no designs left", async () => {
    const p = await project("basic");
    await attach(post(`/api/projects/${p.id}/attach`, { designId: D1, room: "Hall" }), ctx(p.id));
    const response = await attach(post(`/api/projects/${p.id}/attach`, { designId: D2, room: "Hall" }), ctx(p.id));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ result: "used-up" });
  });

  it("answers 404 for another user's project and 403 to another origin", async () => {
    const theirs = await project("smart", "22222222-2222-4222-8222-222222222222");
    expect((await attach(post(`/api/projects/${theirs.id}/attach`, { designId: D1, room: "Hall" }), ctx(theirs.id))).status).toBe(404);
    const p = await project("smart");
    expect(
      (await attach(post(`/api/projects/${p.id}/attach`, { designId: D1, room: "Hall" }, "https://evil.example"), ctx(p.id))).status,
    ).toBe(403);
  });

  it("answers 503 while payments are off", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    expect((await attach(post("/api/projects/x/attach", { designId: D1, room: "Hall" }), ctx("x"))).status).toBe(503);
  });
});

describe("POST /api/projects/[id]/rooms", () => {
  it("chooses a design of the room, and refuses one that is not in the project", async () => {
    const p = await project("smart");
    await source.attachDesign(p.id, SAM.userId, D1, "Hall");
    expect((await rooms(post(`/api/projects/${p.id}/rooms`, { room: "Hall", designId: D1 }), ctx(p.id))).status).toBe(200);
    expect((await rooms(post(`/api/projects/${p.id}/rooms`, { room: "Hall", designId: D2 }), ctx(p.id))).status).toBe(404);
  });
});

describe("GET /api/projects/[id]/list", () => {
  it("is not found for a package without the home list", async () => {
    const p = await project("smart");
    expect((await list(new Request(`http://localhost/api/projects/${p.id}/list`), ctx(p.id))).status).toBe(404);
  });

  it("downloads the home list as CSV for Complete Home", async () => {
    const p = await project("complete");
    await source.attachDesign(p.id, SAM.userId, D1, "Hall");
    vi.mocked(getDesign).mockResolvedValue(design({ id: D1, currency: "EUR", items: [] }));
    const response = await list(new Request(`http://localhost/api/projects/${p.id}/list`), ctx(p.id));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="home-list-/);
    expect(await response.text()).toContain("room,product,retailer,price,currency,quantity,link");
  });
});
