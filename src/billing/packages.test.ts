// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isPackageCode, needsLiveCatalogue, PACKAGE_CODES, PACKAGES } from "./packages";

describe("packages", () => {
  it("lists the three packages in order", () => {
    expect(PACKAGE_CODES).toEqual(["basic", "smart", "complete"]);
  });

  it("gives each package the rights from the spec", () => {
    expect(PACKAGES.basic).toEqual({ designs: 1, rooms: 1, fullResolution: true, budgetBreakdown: false, homeList: false });
    expect(PACKAGES.smart).toEqual({ designs: 3, rooms: 1, fullResolution: true, budgetBreakdown: true, homeList: false });
    expect(PACKAGES.complete).toEqual({ designs: 15, rooms: 5, fullResolution: true, budgetBreakdown: true, homeList: true });
  });

  it("recognises package codes only", () => {
    expect(isPackageCode("smart")).toBe(true);
    expect(isPackageCode("SMART")).toBe(false);
    expect(isPackageCode(undefined)).toBe(false);
  });

  it("needs the live catalogue for the packages that promise real furniture", () => {
    expect(needsLiveCatalogue("basic")).toBe(false);
    expect(needsLiveCatalogue("smart")).toBe(true);
    expect(needsLiveCatalogue("complete")).toBe(true);
  });
});
