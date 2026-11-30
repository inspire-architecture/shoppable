import { describe, expect, it } from "vitest";
import { addDays, bounds, daysOf, inPeriod, parseRange, rangeQuery } from "./range";

// A moment late on a UTC day: in most of Europe it is already the next day.
const NOW = new Date("2026-11-30T23:30:00.000Z");

describe("parseRange", () => {
  it("is the last 30 days, today included, by default", () => {
    expect(parseRange({}, NOW)).toEqual({
      key: "30",
      from: "2026-11-01",
      to: "2026-11-30",
      days: 30,
      previous: { from: "2026-10-02", to: "2026-10-31" },
    });
  });

  it("knows today, 7, 30 and 90 days, each ending today (UTC)", () => {
    expect(parseRange({ range: "today" }, NOW)).toMatchObject({
      key: "today",
      from: "2026-11-30",
      to: "2026-11-30",
      days: 1,
      previous: { from: "2026-11-29", to: "2026-11-29" },
    });
    expect(parseRange({ range: "7" }, NOW)).toMatchObject({
      key: "7",
      from: "2026-11-24",
      to: "2026-11-30",
      days: 7,
      previous: { from: "2026-11-17", to: "2026-11-23" },
    });
    expect(parseRange({ range: "90" }, NOW)).toMatchObject({
      key: "90",
      from: "2026-09-02",
      to: "2026-11-30",
      days: 90,
      previous: { from: "2026-06-04", to: "2026-09-01" },
    });
  });

  it("uses UTC day boundaries, whatever the server's own time zone would say", () => {
    // One second into a UTC day, and one second before its end.
    expect(parseRange({ range: "today" }, new Date("2026-12-01T00:00:01.000Z"))).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-01",
    });
    expect(parseRange({ range: "today" }, new Date("2026-11-30T23:59:59.000Z"))).toMatchObject({
      from: "2026-11-30",
    });
    expect(bounds({ from: "2026-11-24", to: "2026-11-30" })).toEqual({
      from: "2026-11-24T00:00:00.000Z",
      to: "2026-12-01T00:00:00.000Z",
    });
  });

  it("takes a custom range of two days, both inclusive, with the same length before it", () => {
    expect(parseRange({ range: "custom", from: "2026-11-10", to: "2026-11-14" }, NOW)).toEqual({
      key: "custom",
      from: "2026-11-10",
      to: "2026-11-14",
      days: 5,
      previous: { from: "2026-11-05", to: "2026-11-09" },
    });
    expect(parseRange({ range: "custom", from: "2026-11-30", to: "2026-11-30" }, NOW)).toMatchObject({
      key: "custom",
      days: 1,
    });
  });

  it("crosses a month, a year and a leap day correctly", () => {
    expect(parseRange({ range: "custom", from: "2027-12-30", to: "2028-01-02" }, new Date("2028-06-01T00:00:00Z"))).toMatchObject({
      days: 4,
      previous: { from: "2027-12-26", to: "2027-12-29" },
    });
    expect(parseRange({ range: "custom", from: "2028-02-28", to: "2028-03-01" }, new Date("2028-06-01T00:00:00Z")).days).toBe(3);
  });

  it("falls back to the default for a custom range that is not one", () => {
    const fallback = parseRange({}, NOW);
    for (const query of [
      { range: "custom" },
      { range: "custom", from: "2026-11-10" },
      { range: "custom", from: "2026-11-14", to: "2026-11-10" },
      { range: "custom", from: "2026-11-10", to: "2026-12-01" },
      { range: "custom", from: "2026-02-31", to: "2026-03-02" },
      { range: "custom", from: "10/11/2026", to: "14/11/2026" },
      { range: "custom", from: "2020-01-01", to: "2026-11-30" },
      { range: "custom", from: "2026-11-10'; drop table users;--", to: "2026-11-14" },
    ]) {
      expect(parseRange(query, NOW), JSON.stringify(query)).toEqual(fallback);
    }
  });

  it("falls back to the default for an unknown preset, and reads the first of repeated values", () => {
    expect(parseRange({ range: "365" }, NOW).key).toBe("30");
    expect(parseRange({ range: "" }, NOW).key).toBe("30");
    expect(parseRange({ range: ["7", "90"] }, NOW).key).toBe("7");
  });

  it("accepts a custom range of a year and no more", () => {
    expect(parseRange({ range: "custom", from: "2025-11-30", to: "2026-11-30" }, NOW).days).toBe(366);
    expect(parseRange({ range: "custom", from: "2025-11-29", to: "2026-11-30" }, NOW).key).toBe("30");
  });
});

describe("rangeQuery", () => {
  it("writes a range back as the query that asks for it", () => {
    expect(rangeQuery(parseRange({ range: "7" }, NOW))).toBe("range=7");
    expect(rangeQuery(parseRange({ range: "custom", from: "2026-11-10", to: "2026-11-14" }, NOW))).toBe(
      "range=custom&from=2026-11-10&to=2026-11-14",
    );
  });
});

describe("days", () => {
  it("lists every day of a period in order", () => {
    expect(daysOf({ from: "2026-11-29", to: "2026-12-02" })).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(daysOf(parseRange({ range: "90" }, NOW))).toHaveLength(90);
  });

  it("adds and subtracts days", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("says whether a day lies in a period, ends included", () => {
    const period = { from: "2026-11-10", to: "2026-11-14" };
    expect(inPeriod("2026-11-10", period)).toBe(true);
    expect(inPeriod("2026-11-14", period)).toBe(true);
    expect(inPeriod("2026-11-09", period)).toBe(false);
    expect(inPeriod("2026-11-15", period)).toBe(false);
  });
});
