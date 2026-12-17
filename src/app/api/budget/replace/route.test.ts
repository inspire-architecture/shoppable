// @vitest-environment node
import { describe, expect, it } from "vitest";
import { POST } from "./route";

const base = {
  currency: "GBP",
  country: "GB",
  roomType: "Living room",
  required: [
    { category: "sofa", priority: 1, quantity: 1 },
    { category: "table", priority: 2, quantity: 1 },
  ],
  optional: [{ category: "lighting", priority: 3, quantity: 1 }],
  productIds: [
    "mustard-velvet-sofa-gb",
    "travertine-coffee-table-gb",
    "ash-writing-desk-gb",
    "black-desk-lamp-gb",
    "rattan-arc-floor-lamp-gb",
  ],
  selection: [
    { category: "sofa", productId: "mustard-velvet-sofa-gb" },
    { category: "table", productId: "travertine-coffee-table-gb" },
    { category: "lighting", productId: "black-desk-lamp-gb" },
  ],
};

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/budget/replace", {
    method: "POST",
    headers: { origin: "http://localhost", "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/budget/replace", () => {
  it("recalculates the total for a swap that fits", async () => {
    // budget 2 000 → spendable 1 900; sofa 1 295 + desk 229 + lamp 39 = 1 563
    const res = await POST(
      req({ ...base, budget: "2000", category: "table", productId: "ash-writing-desk-gb" }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.package.total).toEqual({ minor: 156300, currency: "GBP" });
  });

  it("refuses a replacement that breaks the budget and returns alternatives", async () => {
    // budget 1 900 → spendable 1 805; sofa 1 295 + table 420 + arc lamp 285 = 2 000
    const res = await POST(
      req({ ...base, budget: "1900", category: "lighting", productId: "rattan-arc-floor-lamp-gb" }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("over-budget");
    expect(body.overage).toEqual({ minor: 19500, currency: "GBP" });
    expect(body.alternatives.map((a: { productId: string }) => a.productId)).toEqual(["black-desk-lamp-gb"]);
  });

  it("rejects a malformed request", async () => {
    expect((await POST(req({ ...base, budget: "2000", category: "table" }))).status).toBe(400);
  });

  it("refuses cross-origin requests", async () => {
    const res = await POST(
      req({ ...base, budget: "2000", category: "table", productId: "ash-writing-desk-gb" }, { origin: "https://evil.example" }),
    );
    expect(res.status).toBe(403);
  });
});
