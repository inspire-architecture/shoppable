import type { Dictionary } from "@/i18n/get-dictionary";

// How the admin panel writes days, changes and percentages. No server code.

type Labels = Dictionary["admin"];

/** "14 Nov 2026", from a UTC day. */
export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00.000Z`),
  );
}

/** "14 Nov": a day on a chart's axis. */
export function formatDayShort(day: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00.000Z`),
  );
}

/** "14 Nov 2026, 10:15", from an ISO timestamp, in UTC. */
export function formatMoment(iso: string | null, fallback: string): string {
  if (iso === null || Number.isNaN(Date.parse(iso))) {
    return fallback;
  }
  return `${formatDay(iso.slice(0, 10))}, ${iso.slice(11, 16)}`;
}

export function formatPercent(fraction: number): string {
  const percent = Math.abs(fraction) * 100;
  return `${percent >= 10 || Number.isInteger(percent) ? Math.round(percent) : percent.toFixed(1)}%`;
}

/**
 * A change against the period before, in words: "Up 25%", "Down 8%", "No
 * change", or that there was nothing to compare with. Never a colour.
 */
export function describeChange(fraction: number | null, labels: Labels["compare"]): string {
  if (fraction === null) {
    return labels.nothingBefore;
  }
  if (Math.abs(fraction) < 0.0005) {
    return labels.same;
  }
  return fraction > 0 ? labels.up(formatPercent(fraction)) : labels.down(formatPercent(fraction));
}
