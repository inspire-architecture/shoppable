import type { ReactNode } from "react";

/**
 * One figure of the chosen period with the same figure of the period before
 * it: a label, the value in `.t-figure`, the change in words and the earlier
 * value. Several `lines` are shown one under the other, for amounts in
 * different currencies that must not be added up.
 */
export function StatTile({
  label,
  value,
  lines,
  change,
  before,
  note,
}: {
  label: string;
  /** The figure, already formatted. */
  value?: string;
  /** In place of `value`: one line per currency. */
  lines?: readonly string[];
  /** "Up 25%", or null to leave the comparison out. */
  change?: string | null;
  /** "1,204 in the period before". */
  before?: string | null;
  note?: ReactNode;
}) {
  return (
    <div className="admin-tile" data-tile>
      <p className="t-label">{label}</p>
      {lines ? (
        <p className="admin-tile-value t-figure" data-lines={lines.length > 1 ? "true" : undefined} data-value>
          {lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      ) : (
        <p className="admin-tile-value t-figure" data-value>
          {value}
        </p>
      )}
      {change ? <p className="admin-tile-change">{change}</p> : null}
      {before ? (
        <p className="admin-tile-before" data-before>
          {before}
        </p>
      ) : null}
      {note ? <p className="admin-tile-note">{note}</p> : null}
    </div>
  );
}
