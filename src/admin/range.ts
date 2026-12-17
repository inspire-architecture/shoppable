// The period the admin panel shows. It is kept in the address
// (?range=7, or ?range=custom&from=2026-11-01&to=2026-11-14), so a view can be
// bookmarked and every link carries it along. A day is a UTC day, from
// 00:00:00 to the next 00:00:00, as everywhere the site counts by day. This
// file has no server code in it.

export const RANGE_PRESETS = ["today", "7", "30", "90"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
export type RangeKey = RangePreset | "custom";

export const DEFAULT_RANGE: RangePreset = "30";
/** The longest custom range, in days. */
export const MAX_RANGE_DAYS = 366;

export type Period = {
  /** The first UTC day, YYYY-MM-DD. */
  from: string;
  /** The last UTC day, inclusive. */
  to: string;
};

export type DateRange = Period & {
  key: RangeKey;
  /** How many UTC days the range covers. */
  days: number;
  /** The same number of days right before the range. */
  previous: Period;
};

const DAY_MS = 86_400_000;
const PRESET_DAYS: Record<RangePreset, number> = { today: 1, "7": 7, "30": 30, "90": 90 };

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The time, in milliseconds, at which a UTC day starts; NaN for what is not a real day. */
function startOf(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return Number.NaN;
  }
  const time = Date.parse(`${day}T00:00:00.000Z`);
  // "2026-02-31" parses in some engines by rolling over: only a day that
  // reads back as itself is a day.
  return Number.isNaN(time) || utcDay(new Date(time)) !== day ? Number.NaN : time;
}

/** The UTC day `count` days after `day` (before it, for a negative count). */
export function addDays(day: string, count: number): string {
  return utcDay(new Date(startOf(day) + count * DAY_MS));
}

function build(key: RangeKey, from: string, to: string): DateRange {
  const days = Math.round((startOf(to) - startOf(from)) / DAY_MS) + 1;
  return {
    key,
    from,
    to,
    days,
    previous: { from: addDays(from, -days), to: addDays(from, -1) },
  };
}

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/**
 * The range a query string asks for. "today", "7", "30" and "90" end today
 * (UTC) and go back that many days, today included. "custom" takes `from` and
 * `to`, both inclusive; it must be two real days in order, not in the future
 * and at most a year long. Anything else is the default, the last 30 days.
 */
export function parseRange(
  query: Record<string, string | string[] | undefined>,
  now: Date = new Date(),
): DateRange {
  const today = utcDay(now);
  const key = one(query.range);

  if (key === "custom") {
    const from = one(query.from);
    const to = one(query.to);
    const start = startOf(from);
    const end = startOf(to);
    if (
      !Number.isNaN(start) &&
      !Number.isNaN(end) &&
      start <= end &&
      end <= startOf(today) &&
      (end - start) / DAY_MS < MAX_RANGE_DAYS
    ) {
      return build("custom", from, to);
    }
  }

  const preset = (RANGE_PRESETS as readonly string[]).includes(key) ? (key as RangePreset) : DEFAULT_RANGE;
  return build(preset, addDays(today, 1 - PRESET_DAYS[preset]), today);
}

/** The query string that asks for a range again, without the question mark. */
export function rangeQuery(range: Pick<DateRange, "key" | "from" | "to">): string {
  return range.key === "custom"
    ? `range=custom&from=${range.from}&to=${range.to}`
    : `range=${range.key}`;
}

/** Every UTC day of a period, in order. */
export function daysOf(period: Period): string[] {
  const days: string[] = [];
  for (let day = period.from; day <= period.to; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

/** The moments a period starts and ends, for a query on a timestamp: from inclusive, to exclusive. */
export function bounds(period: Period): { from: string; to: string } {
  return { from: `${period.from}T00:00:00.000Z`, to: `${addDays(period.to, 1)}T00:00:00.000Z` };
}

export function inPeriod(day: string, period: Period): boolean {
  return day >= period.from && day <= period.to;
}
