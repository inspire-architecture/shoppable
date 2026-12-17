// Money in the admin panel. Amounts of different currencies are never added
// together: a total is a list, one entry per currency. Revenue is in pounds
// and euros; what the tools cost is in US dollars and always says so. This
// file has no server code in it.

export type Money = { currency: string; amount: number };

function isCurrency(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

/**
 * The totals of a list of amounts, one per currency, in the order of the
 * currency codes. Each currency is added in hundredths, so 0.1 + 0.2 is 0.3.
 * An amount without a known currency is left out rather than guessed at.
 */
export function sumByCurrency(
  items: readonly { amount: number | null; currency: string | null }[],
): Money[] {
  const cents = new Map<string, number>();
  for (const item of items) {
    const currency = item.currency?.trim().toUpperCase() ?? "";
    if (item.amount === null || !Number.isFinite(item.amount) || !isCurrency(currency)) {
      continue;
    }
    cents.set(currency, (cents.get(currency) ?? 0) + Math.round(item.amount * 100));
  }
  return [...cents]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([currency, amount]) => ({ currency, amount: amount / 100 }));
}

/** "£1,234.50", "€85.00", "US$12.34": always with the pence, always with its currency. */
export function formatMoney(money: Money): string {
  if (!isCurrency(money.currency)) {
    return `${money.amount.toFixed(2)} ${money.currency}`;
  }
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: money.currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(money.amount);
  } catch {
    return `${money.amount.toFixed(2)} ${money.currency}`;
  }
}

/**
 * Totals of several currencies side by side, "£120.00 · €85.00", never one
 * sum. `empty` is what to show when there is nothing in any currency.
 */
export function formatTotals(totals: readonly Money[], empty: string): string {
  return totals.length === 0 ? empty : totals.map(formatMoney).join(" · ");
}

/**
 * A cost in US dollars, labelled as such: "US$12.34". Amounts under a dollar
 * keep up to four decimals, because one model turn costs a fraction of a
 * cent: "US$0.0032", but "US$0.03".
 */
export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: amount !== 0 && Math.abs(amount) < 1 ? 4 : 2,
  }).format(amount);
}

/** A cost on a chart's axis, as short as it can be: "US$0.5", "US$20", "US$0.005". */
export function formatUsdAxis(amount: number): string {
  return `US$${Number(amount.toPrecision(2))}`;
}

/** "12,345", for counts. */
export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(value);
}

/** "1.2M", "34.5k", "812": for token counts on a tile. */
export function formatCompact(value: number): string {
  const short = (scaled: number, unit: string) => `${scaled.toFixed(1).replace(/\.0$/, "")}${unit}`;
  const size = Math.abs(value);
  if (size >= 999_950_000) {
    return short(value / 1_000_000_000, "bn");
  }
  if (size >= 999_950) {
    return short(value / 1_000_000, "M");
  }
  if (size >= 1000) {
    return short(value / 1000, "k");
  }
  return formatCount(value);
}
