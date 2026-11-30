import { describe, expect, it } from "vitest";
import {
  formatCompact,
  formatCount,
  formatMoney,
  formatTotals,
  formatUsd,
  formatUsdAxis,
  sumByCurrency,
} from "./money";

describe("sumByCurrency", () => {
  it("adds each currency on its own and never mixes them into one total", () => {
    const totals = sumByCurrency([
      { amount: 9, currency: "GBP" },
      { amount: 12, currency: "EUR" },
      { amount: 9, currency: "GBP" },
      { amount: 5.5, currency: "USD" },
    ]);

    expect(totals).toEqual([
      { currency: "EUR", amount: 12 },
      { currency: "GBP", amount: 18 },
      { currency: "USD", amount: 5.5 },
    ]);
    // 9 + 12 + 9 + 5.5 appears nowhere.
    expect(totals.some((total) => total.amount === 35.5)).toBe(false);
  });

  it("adds in hundredths, without the errors of floating point", () => {
    expect(sumByCurrency([{ amount: 0.1, currency: "GBP" }, { amount: 0.2, currency: "GBP" }])).toEqual([
      { currency: "GBP", amount: 0.3 },
    ]);
    expect(
      sumByCurrency(Array.from({ length: 100 }, () => ({ amount: 9.99, currency: "EUR" }))),
    ).toEqual([{ currency: "EUR", amount: 999 }]);
  });

  it("treats the case of a currency code as one currency", () => {
    expect(sumByCurrency([{ amount: 1, currency: "gbp" }, { amount: 2, currency: " GBP " }])).toEqual([
      { currency: "GBP", amount: 3 },
    ]);
  });

  it("leaves out what has no amount or no currency, rather than guessing one", () => {
    expect(
      sumByCurrency([
        { amount: null, currency: "GBP" },
        { amount: 5, currency: null },
        { amount: 5, currency: "" },
        { amount: 5, currency: "pounds" },
        { amount: Number.NaN, currency: "GBP" },
      ]),
    ).toEqual([]);
  });

  it("is empty for nothing", () => {
    expect(sumByCurrency([])).toEqual([]);
  });
});

describe("formatMoney", () => {
  it("formats each currency with its own sign and always two decimals", () => {
    expect(formatMoney({ currency: "GBP", amount: 1234.5 })).toBe("£1,234.50");
    expect(formatMoney({ currency: "EUR", amount: 85 })).toBe("€85.00");
    expect(formatMoney({ currency: "USD", amount: 12.345 })).toBe("US$12.35");
  });

  it("falls back to the code for a currency it does not know", () => {
    expect(formatMoney({ currency: "points", amount: 3 })).toBe("3.00 points");
  });
});

describe("formatTotals", () => {
  it("shows several currencies side by side, not as one figure", () => {
    expect(
      formatTotals(
        [
          { currency: "EUR", amount: 85 },
          { currency: "GBP", amount: 120 },
        ],
        "None",
      ),
    ).toBe("€85.00 · £120.00");
  });

  it("says so when there is nothing", () => {
    expect(formatTotals([], "None yet")).toBe("None yet");
  });
});

describe("formatUsd", () => {
  it("labels costs as US dollars", () => {
    expect(formatUsd(12.34)).toBe("US$12.34");
    expect(formatUsd(0)).toBe("US$0.00");
    expect(formatUsd(1234.5)).toBe("US$1,234.50");
  });

  it("keeps up to four decimals under a dollar, where a model turn's cost lives", () => {
    expect(formatUsd(0.0032)).toBe("US$0.0032");
    expect(formatUsd(0.03)).toBe("US$0.03");
    expect(formatUsd(0.9575)).toBe("US$0.9575");
    expect(formatUsd(0.00004)).toBe("US$0.00");
  });

  it("is short on a chart's axis, and still says US dollars", () => {
    expect(formatUsdAxis(0)).toBe("US$0");
    expect(formatUsdAxis(0.5)).toBe("US$0.5");
    expect(formatUsdAxis(1)).toBe("US$1");
    expect(formatUsdAxis(0.005)).toBe("US$0.005");
    expect(formatUsdAxis(250)).toBe("US$250");
  });
});

describe("counts", () => {
  it("groups thousands and shortens large figures", () => {
    expect(formatCount(12345)).toBe("12,345");
    expect(formatCompact(812)).toBe("812");
    expect(formatCompact(34_500)).toBe("34.5k");
    expect(formatCompact(2000)).toBe("2k");
    expect(formatCompact(999_960)).toBe("1M");
    expect(formatCompact(1_234_567)).toBe("1.2M");
  });
});
