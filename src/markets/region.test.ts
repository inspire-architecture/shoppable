import { describe, expect, it } from "vitest";
import { regionFor } from "./region";

describe("regionFor", () => {
  it("serves a visitor from a country with its own market in that market", () => {
    expect(regionFor("GB", "de")).toEqual({ country: "GB", market: "GB", served: true });
    expect(regionFor("DE", "en")).toEqual({ country: "DE", market: "DE", served: true });
  });

  it("falls back to the language's market for a country without one and says so", () => {
    expect(regionFor("BG", "en")).toEqual({ country: "BG", market: "GB", served: false });
    expect(regionFor("AT", "de")).toEqual({ country: "AT", market: "DE", served: false });
  });

  it("does not guess when the country is not known", () => {
    expect(regionFor(null, "de")).toEqual({ country: null, market: "DE", served: null });
    expect(regionFor("XX", "en")).toEqual({ country: null, market: "GB", served: null });
    expect(regionFor("gb ", "en")).toEqual({ country: "GB", market: "GB", served: true });
  });
});
