// Money for the budget engine. Every amount is an integer number of minor
// units (cents, pence); no floating point ever touches a price, a total or a
// budget. Amounts typed in major units are parsed from decimal strings.

export type Currency = "EUR" | "GBP" | "USD";

export type Money = { minor: number; currency: Currency };

/** Minor units per major unit. Every supported currency has two decimals. */
const MINOR_PER_MAJOR = 100;

function checkSafe(minor: number): number {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`not a safe whole number of minor units: ${minor}`);
  }
  return minor;
}

function sameCurrency(a: Money, b: Money): Currency {
  if (a.currency !== b.currency) {
    throw new TypeError(`cannot combine ${a.currency} with ${b.currency}`);
  }
  return a.currency;
}

export function money(minor: number, currency: Currency): Money {
  return { minor: checkSafe(minor), currency };
}

const MAJOR = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

/** Parses "12", "12.5" or "12.50" into minor units. Anything else throws. */
export function parseMajor(value: string, currency: Currency): Money {
  const match = MAJOR.exec(value);
  if (!match) {
    throw new RangeError(`not an amount with at most two decimals: "${value}"`);
  }
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  return money(whole * MINOR_PER_MAJOR + fraction, currency);
}

export function add(a: Money, b: Money): Money {
  return money(a.minor + b.minor, sameCurrency(a, b));
}

export function subtract(a: Money, b: Money): Money {
  return money(a.minor - b.minor, sameCurrency(a, b));
}

export function sum(items: Money[], currency: Currency): Money {
  return items.reduce((total, item) => add(total, item), money(0, currency));
}

/** Multiplies by a whole, non-negative count, such as a quantity. */
export function multiply(m: Money, n: number): Money {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`not a whole, non-negative count: ${n}`);
  }
  return money(m.minor * n, m.currency);
}

export function compare(a: Money, b: Money): -1 | 0 | 1 {
  sameCurrency(a, b);
  return a.minor < b.minor ? -1 : a.minor > b.minor ? 1 : 0;
}

/**
 * The contingency reserve: the budget times basis points over 10 000,
 * rounded up, so the amount left to spend is rounded down.
 */
export function reserveOf(budget: Money, basisPoints: number): Money {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError(`basis points must be a whole number from 0 to 10000: ${basisPoints}`);
  }
  const product = checkSafe(budget.minor * basisPoints);
  return money(Math.ceil(product / 10_000), budget.currency);
}

/** Whole major units, rounded up: a conservative cost. */
export function wholeUnitsUp(m: Money): number {
  return Math.ceil(m.minor / MINOR_PER_MAJOR);
}

/** Whole major units, rounded down: a conservative limit. */
export function wholeUnitsDown(m: Money): number {
  return Math.floor(m.minor / MINOR_PER_MAJOR);
}

export function formatMoney(m: Money, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: m.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(m.minor / MINOR_PER_MAJOR);
}
