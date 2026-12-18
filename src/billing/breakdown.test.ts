import { describe, expect, it } from "vitest";
import { design } from "@/designs/test-helpers";
import type { StoredItem } from "@/designs/types";
import { homeListCsv, projectBreakdown } from "./breakdown";

function item(patch: Partial<StoredItem>): StoredItem {
  return {
    id: "i1",
    position: 0,
    productId: "p1",
    name: "Chair",
    category: "chair",
    price: 129.99,
    quantity: 1,
    currency: "EUR",
    illustrative: false,
    retailer: "Shop",
    url: "https://shop.example/chair",
    ...patch,
  };
}

describe("projectBreakdown", () => {
  it("sums each room by category in minor units", () => {
    const living = design({
      currency: "EUR",
      items: [item({ quantity: 2 }), item({ id: "i2", category: "sofa", price: 899 }), item({ id: "i3", category: null, price: 0.5 })],
    });
    const hall = design({ currency: "EUR", items: [item({ id: "i4", price: 10.1, quantity: 3 })] });
    const result = projectBreakdown([
      { room: "Living room", design: living },
      { room: "Hall", design: hall },
    ]);
    expect(result.currency).toBe("EUR");
    expect(result.rooms[0]).toEqual({
      room: "Living room",
      totalMinor: 25998 + 89900 + 50,
      byCategory: [
        { category: "chair", totalMinor: 25998 },
        { category: "sofa", totalMinor: 89900 },
        { category: "other", totalMinor: 50 },
      ],
    });
    expect(result.rooms[1].totalMinor).toBe(3030);
    expect(result.totalMinor).toBe(25998 + 89900 + 50 + 3030);
  });

  it("refuses rooms priced in different currencies", () => {
    expect(() =>
      projectBreakdown([
        { room: "A", design: design({ currency: "EUR", items: [item({})] }) },
        { room: "B", design: design({ currency: "GBP", items: [item({ currency: "GBP" })] }) },
      ]),
    ).toThrow();
  });
});

describe("homeListCsv", () => {
  it("writes a BOM, a header and quoted rows", () => {
    const csv = homeListCsv([{ room: "Hall", design: design({ currency: "EUR", items: [item({ quantity: 2 })] }) }], "en");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe("room,product,retailer,price,currency,quantity,link");
    expect(lines[1]).toBe('"Hall","Chair","Shop","129.99","EUR","2","https://shop.example/chair"');
  });

  it("escapes quotes and defuses formulas", () => {
    const csv = homeListCsv(
      [{ room: "=HYPERLINK(1)", design: design({ currency: "EUR", items: [item({ name: 'Sofa "Max"', retailer: "+Shop", url: null })] }) }],
      "de",
    );
    const row = csv.slice(1).trimEnd().split("\r\n")[1];
    expect(row).toBe(`"'=HYPERLINK(1)","Sofa ""Max""","'+Shop","129,99","EUR","1",""`);
  });

  it("defuses a formula hidden behind a leading tab or carriage return", () => {
    const csv = homeListCsv(
      [{ room: "\t=1+1", design: design({ currency: "EUR", items: [item({ name: "\r=cmd", retailer: "\n@x" })] }) }],
      "en",
    );
    const row = csv.slice(1).trimEnd().split("\r\n")[1];
    expect(row.startsWith(`"'\t=1+1","'\r=cmd","'\n@x"`)).toBe(true);
  });

  it("lists rooms priced in different currencies, each price with its own currency", () => {
    const csv = homeListCsv(
      [
        { room: "Hall", design: design({ currency: "EUR", items: [item({ currency: "EUR" })] }) },
        { room: "Study", design: design({ currency: "GBP", items: [item({ currency: "GBP", price: 99 })] }) },
      ],
      "en",
    );
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[1]).toContain('"129.99","EUR"');
    expect(lines[2]).toContain('"99.00","GBP"');
  });

  it("gives an illustrative item no link: it is not a product for sale", () => {
    const csv = homeListCsv(
      [{ room: "Hall", design: design({ currency: "EUR", items: [item({ illustrative: true, url: "https://shop.example/x" })] }) }],
      "en",
    );
    expect(csv).not.toContain("https://shop.example/x");
  });
});
