// What each paid package gives. These are rules the code enforces, so they
// live here; the prices are data and live in the `package_prices` table.

export type PackageCode = "basic" | "smart" | "complete";

export const PACKAGE_CODES: readonly PackageCode[] = ["basic", "smart", "complete"];

export type PackageRights = {
  /** Paid designs in the project. */
  designs: number;
  /** Distinct rooms in the project. */
  rooms: number;
  fullResolution: true;
  budgetBreakdown: boolean;
  /** One shopping list across the project's rooms. */
  homeList: boolean;
};

export const PACKAGES: Readonly<Record<PackageCode, PackageRights>> = {
  basic: { designs: 1, rooms: 1, fullResolution: true, budgetBreakdown: false, homeList: false },
  smart: { designs: 3, rooms: 1, fullResolution: true, budgetBreakdown: true, homeList: false },
  complete: { designs: 15, rooms: 5, fullResolution: true, budgetBreakdown: true, homeList: true },
};

/** The packages' names, the same in every language. */
export const PACKAGE_NAMES: Readonly<Record<PackageCode, string>> = {
  basic: "Basic",
  smart: "Smart Shopping",
  complete: "Complete Home",
};

export function isPackageCode(value: unknown): value is PackageCode {
  return typeof value === "string" && (PACKAGE_CODES as readonly string[]).includes(value);
}

/** SMART and COMPLETE promise real furniture: they are sold only where the live catalogue is on. */
export function needsLiveCatalogue(code: PackageCode): boolean {
  return code !== "basic";
}
