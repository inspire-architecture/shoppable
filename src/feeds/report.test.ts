// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { WritePlan } from "./plan";
import { formatReport } from "./report";

const plan: WritePlan = {
  merchants: [{ id: "awin-9", name: "New Shop", country: "DE", currency: "EUR" }],
  upserts: [],
  priceRows: [],
  deactivate: ["uuid-1"],
  guarded: [{ merchantId: "awin-1", valid: 4, active: 10 }],
  counts: { new: 3, updated: 2, unchanged: 5, priceChanges: 1 },
};

const rejections = [1, 2, 3, 4, 5, 6, 7].map((line) => ({ line, sourceProductId: `p${line}`, reason: "bad-price" as const }));

describe("formatReport", () => {
  const text = formatReport({ rowsRead: 20, plan, rejections, hosts: ["feeds.example"], dryRun: false });

  it("states the counts", () => {
    expect(text).toContain("Rows read: 20");
    expect(text).toContain("New: 3");
    expect(text).toContain("Updated: 2");
    expect(text).toContain("Unchanged: 5");
    expect(text).toContain("Price changes: 1");
    expect(text).toContain("New merchants: 1 (New Shop)");
    expect(text).toContain("Deactivated: 1");
  });

  it("lists rejections per reason with up to 5 examples", () => {
    expect(text).toContain("bad-price: 7");
    expect(text).toContain("line 5 (p5)");
    expect(text).not.toContain("line 6 (p6)");
  });

  it("names guarded merchants with their numbers", () => {
    expect(text).toContain("awin-1: 4 valid rows for 10 active products");
  });

  it("names the hosts reached", () => {
    expect(text).toContain("Hosts reached: feeds.example");
  });

  it("says when nothing was written", () => {
    expect(formatReport({ rowsRead: 1, plan, rejections: [], hosts: [], dryRun: true })).toContain("Dry run: nothing written.");
    expect(text).not.toContain("Dry run");
  });
});
