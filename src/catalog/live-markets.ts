// The switch for real products, one market at a time. Off by default: with
// no market listed, the site shows the demo catalogue exactly as before.

type Env = Record<string, string | undefined>;

export type LiveMarket = "GB" | "DE";

/** The markets in LIVE_CATALOG_MARKETS (a comma list); anything but GB and DE is ignored. */
export function liveMarkets(env: Env = process.env): ReadonlySet<LiveMarket> {
  const markets = new Set<LiveMarket>();
  for (const entry of (env.LIVE_CATALOG_MARKETS ?? "").split(",")) {
    const market = entry.trim().toUpperCase();
    if (market === "GB" || market === "DE") markets.add(market);
  }
  return markets;
}

const DEFAULT_MAX_AGE_DAYS = 7;

/** How many days after its last import a product is still offered: 1 to 365, else 7. */
export function maxAgeDays(env: Env = process.env): number {
  const raw = env.LIVE_CATALOG_MAX_AGE_DAYS?.trim() ?? "";
  if (!/^\d{1,3}$/.test(raw)) return DEFAULT_MAX_AGE_DAYS;
  const days = Number(raw);
  return days >= 1 && days <= 365 ? days : DEFAULT_MAX_AGE_DAYS;
}
