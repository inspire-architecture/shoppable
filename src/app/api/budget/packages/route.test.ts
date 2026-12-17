// @vitest-environment node
import { describe, expect, it } from "vitest";
import { POST } from "./route";

const LIVING_ROOM_GB = [
  "mustard-velvet-sofa-gb",
  "forest-boucle-armchair-gb",
  "travertine-coffee-table-gb",
  "rattan-arc-floor-lamp-gb",
  "cream-sage-wool-rug-gb",
];

const validBody = {
  budget: "2600",
  currency: "GBP",
  country: "GB",
  roomType: "Living room",
  required: [
    { category: "sofa", priority: 1, quantity: 1 },
    { category: "table", priority: 2, quantity: 1 },
  ],
  optional: [
    { category: "armchair", priority: 3, quantity: 1 },
    { category: "lighting", priority: 4, quantity: 1 },
  ],
  productIds: LIVING_ROOM_GB,
};

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/budget/packages", {
    method: "POST",
    headers: { origin: "http://localhost", "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/budget/packages", () => {
  it("gives the same answer whatever order the ids come in, unknown ids included", async () => {
    const ids = [...LIVING_ROOM_GB, "zz-not-a-product", "aa-not-a-product"];
    const a = await (await POST(req({ ...validBody, productIds: ids }))).text();
    const b = await (await POST(req({ ...validBody, productIds: [...ids].reverse() }))).text();
    expect(b).toBe(a);
  });

  it("returns packages within the budget for the demo catalogue", async () => {
    const res = await POST(req(validBody));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.spendable).toEqual({ minor: 247000, currency: "GBP" });
    for (const p of Object.values(body.packages) as ({ total: { minor: number } } | null)[]) {
      if (p) expect(p.total.minor).toBeLessThanOrEqual(247000);
    }
    expect(body.packages.balanced.flags.illustrative).toBe(true);
    expect(body.packages.balanced.totalIsMinimum).toBe(true);
  });

  it("explains a budget that is too small", async () => {
    const res = await POST(req({ ...validBody, budget: "500" }));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("insufficient");
  });

  it("refuses prices or any other field the browser adds", async () => {
    const res = await POST(req({ ...validBody, prices: { "mustard-velvet-sofa-gb": 1 } }));
    expect(res.status).toBe(400);
  });

  it("rejects oversized, empty or malformed budgets fast", async () => {
    for (const budget of ["0", "100000.01", "-5", "1e9", "12.345", ""]) {
      expect((await POST(req({ ...validBody, budget }))).status).toBe(400);
    }
    const many = Array.from({ length: 201 }, (_, i) => `p${i}`);
    expect((await POST(req({ ...validBody, productIds: many }))).status).toBe(400);
    expect(
      (await POST(req({ ...validBody, required: [{ category: "sofa", priority: 1, quantity: 13 }] }))).status,
    ).toBe(400);
    expect((await POST(req("not json"))).status).toBe(400);
  });

  it("rejects a category listed twice", async () => {
    const res = await POST(
      req({ ...validBody, optional: [{ category: "sofa", priority: 3, quantity: 1 }] }),
    );
    expect(res.status).toBe(400);
  });

  it("refuses cross-origin requests", async () => {
    expect((await POST(req(validBody, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("says when a country has no products yet", async () => {
    const res = await POST(req({ ...validBody, country: "FR", currency: "EUR" }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "country-not-served" });
    expect((await POST(req({ ...validBody, currency: "EUR" }))).status).toBe(422);
  });

  it("lists ids the catalogue does not have", async () => {
    const res = await POST(req({ ...validBody, productIds: [...LIVING_ROOM_GB, "gone"] }));
    const body = await res.json();
    expect(body.excluded).toContainEqual({ productId: "gone", reason: "unknown-product" });
  });
});
