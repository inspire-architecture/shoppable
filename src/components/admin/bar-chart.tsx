import { useId } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { formatDay, formatDayShort } from "./format";

export type ChartDay = {
  /** The UTC day, YYYY-MM-DD. */
  day: string;
  primary: number;
  secondary?: number;
};

/** The next round figure at or above a value: 1, 2 or 5 times a power of ten. */
export function niceMax(value: number): number {
  if (!(value > 0)) {
    return 1;
  }
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return Number((step * power).toPrecision(12));
}

/**
 * Bars by day, drawn as plain SVG: one bar per day for the primary series in
 * the accent, and behind it, wider and grey, an optional second series. The
 * drawing is a picture with a one-line description; the same figures are in a
 * real table underneath, which opens on request, so nothing is only visible.
 * No script, no animation.
 */
export function BarChart({
  title,
  days,
  primaryName,
  secondaryName,
  format,
  axisFormat = format,
  labels,
}: {
  /** What the chart shows, for its description and the table's caption. */
  title: string;
  days: readonly ChartDay[];
  primaryName: string;
  secondaryName?: string;
  format: (value: number) => string;
  /** How a value is written on the axis, when that should be shorter than `format`. */
  axisFormat?: (value: number) => string;
  labels: Dictionary["admin"]["chart"];
}) {
  const id = useId();
  const hasSecondary = secondaryName !== undefined;
  const top = niceMax(Math.max(0, ...days.map((day) => Math.max(day.primary, day.secondary ?? 0))));
  const empty = days.every((day) => day.primary === 0 && (day.secondary ?? 0) === 0);
  const peak = days.reduce((best, day) => (day.primary > best.primary ? day : best), days[0]);

  // One slot of 10 units per day; the bars leave a gap between slots.
  const slot = 10;
  const width = Math.max(days.length, 1) * slot;
  const height = 100;
  const y = (value: number) => height - (Math.min(value, top) / top) * height;
  const description =
    days.length === 0 || empty
      ? `${title}. ${labels.none}`
      : `${title}, ${formatDay(days[0].day)} to ${formatDay(days[days.length - 1].day)}. ${labels.peak(
          `${format(peak.primary)} ${primaryName.toLowerCase()}`,
          formatDay(peak.day),
        )}`;
  const middle = days[Math.floor((days.length - 1) / 2)];

  return (
    <figure className="admin-chart" data-chart data-axis={axisFormat === format ? undefined : "wide"}>
      <p className="admin-chart-legend" aria-hidden="true">
        <span>
          <i data-series="primary" />
          {primaryName}
        </span>
        {hasSecondary ? (
          <span>
            <i data-series="secondary" />
            {secondaryName}
          </span>
        ) : null}
      </p>

      <div className="admin-chart-plot">
        {empty ? (
          <p className="admin-chart-empty">{labels.none}</p>
        ) : (
          <>
            <div className="admin-chart-y" aria-hidden="true">
              <span style={{ top: "0%" }}>{axisFormat(top)}</span>
              <span style={{ top: "50%" }}>{axisFormat(top / 2)}</span>
              <span style={{ top: "100%" }}>{axisFormat(0)}</span>
            </div>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={description}
              aria-describedby={`${id}-table`}
            >
              {[0, 50, 100].map((line) => (
                <line key={line} x1={0} x2={width} y1={line} y2={line} className="admin-chart-grid" />
              ))}
              {days.map((day, index) => (
                <g key={day.day}>
                  <title>
                    {`${formatDay(day.day)}: ${format(day.primary)} ${primaryName.toLowerCase()}${
                      hasSecondary ? `, ${format(day.secondary ?? 0)} ${secondaryName.toLowerCase()}` : ""
                    }`}
                  </title>
                  {hasSecondary ? (
                    <rect
                      className="admin-chart-secondary"
                      x={index * slot + 1}
                      width={slot - 2}
                      y={y(day.secondary ?? 0)}
                      height={height - y(day.secondary ?? 0)}
                    />
                  ) : null}
                  <rect
                    className="admin-chart-primary"
                    x={index * slot + (hasSecondary ? 2.5 : 1.5)}
                    width={slot - (hasSecondary ? 5 : 3)}
                    y={y(day.primary)}
                    height={height - y(day.primary)}
                  />
                </g>
              ))}
            </svg>
          </>
        )}
      </div>
      {empty || days.length === 0 ? null : (
        <p className="admin-chart-x" aria-hidden="true">
          <span>{formatDayShort(days[0].day)}</span>
          {days.length > 2 ? <span>{formatDayShort(middle.day)}</span> : null}
          {days.length > 1 ? <span>{formatDayShort(days[days.length - 1].day)}</span> : null}
        </p>
      )}

      <details className="admin-details">
        <summary>{labels.table}</summary>
        <div className="admin-table-wrap" tabIndex={0} role="group" aria-label={title}>
          <table id={`${id}-table`} className="admin-table">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">{labels.day}</th>
                <th scope="col" data-numeric="true">
                  {primaryName}
                </th>
                {hasSecondary ? (
                  <th scope="col" data-numeric="true">
                    {secondaryName}
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.day}>
                  <th scope="row">{formatDay(day.day)}</th>
                  <td data-numeric="true">{format(day.primary)}</td>
                  {hasSecondary ? <td data-numeric="true">{format(day.secondary ?? 0)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
