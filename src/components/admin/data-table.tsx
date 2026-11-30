"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type Column = {
  key: string;
  label: string;
  /** Right-aligned, in tabular figures. */
  numeric?: boolean;
};

export type Cell = {
  text: string;
  /** What the column sorts by, when that is not the text: a number, a date. */
  sort?: number | string;
  /** Makes the cell a link. */
  href?: string;
  /** A second line under the text, in the muted colour. */
  detail?: string;
  /** Shown in the muted colour: "price not set", "Not known". */
  muted?: boolean;
  /** A share of the column's total, 0 to 1, drawn as a thin bar under the text. */
  share?: number;
};

export type Row = { id: string; cells: Record<string, Cell> };

export type Sort = { key: string; dir: "asc" | "desc" };

type Labels = { sortBy: string; ascending: string; descending: string };

function compare(a: Cell | undefined, b: Cell | undefined): number {
  const x = a?.sort ?? a?.text ?? "";
  const y = b?.sort ?? b?.text ?? "";
  if (typeof x === "number" && typeof y === "number") {
    return x - y;
  }
  return String(x).localeCompare(String(y), "en", { numeric: true, sensitivity: "base" });
}

/**
 * A table whose columns sort when their header is pressed. The first column
 * is the row's header. Sorting happens here, in the browser, on the rows it
 * was given; a table that is only one page of a longer list is sorted by the
 * server instead: pass `serverSort`, and the headers are links that ask for
 * the list in that order.
 *
 * The header says how the table is sorted (`aria-sort`). A table without rows
 * shows `empty` in place of the table.
 */
export function DataTable({
  caption,
  columns,
  rows,
  initialSort,
  serverSort,
  empty,
  labels,
}: {
  /** Names the table for a screen reader. */
  caption: string;
  columns: readonly Column[];
  rows: readonly Row[];
  initialSort?: Sort;
  serverSort?: { current: Sort; hrefs: Record<string, string> };
  empty: string;
  /** "Sort by {column}" has the column's name put in for "{column}". */
  labels: Labels;
}) {
  const [sort, setSort] = useState<Sort | null>(initialSort ?? null);
  const active = serverSort ? serverSort.current : sort;

  const sorted = useMemo(() => {
    if (serverSort || sort === null) {
      return rows;
    }
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => direction * compare(a.cells[sort.key], b.cells[sort.key]));
  }, [rows, sort, serverSort]);

  if (rows.length === 0) {
    return <p className="admin-panel-note">{empty}</p>;
  }

  const press = (column: Column) =>
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, dir: current.dir === "asc" ? "desc" : "asc" }
        : // Figures start with the largest, names with A.
          { key: column.key, dir: column.numeric ? "desc" : "asc" },
    );

  return (
    <div className="admin-table-wrap" tabIndex={0} role="group" aria-label={caption}>
      <table className="admin-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const state = active?.key === column.key ? active.dir : null;
              const mark = (
                <span aria-hidden="true" className="admin-sort-mark">
                  {state === "asc" ? "▲" : state === "desc" ? "▼" : ""}
                </span>
              );
              const title = labels.sortBy.replace("{column}", column.label);
              const href = serverSort?.hrefs[column.key];
              return (
                <th
                  key={column.key}
                  scope="col"
                  data-numeric={column.numeric ? "true" : undefined}
                  aria-sort={state === "asc" ? "ascending" : state === "desc" ? "descending" : undefined}
                >
                  {serverSort ? (
                    href ? (
                      <Link href={href} className="admin-sort" title={title} scroll={false}>
                        {column.label}
                        {mark}
                      </Link>
                    ) : (
                      column.label
                    )
                  ) : (
                    <button type="button" className="admin-sort" title={title} onClick={() => press(column)}>
                      {column.label}
                      {mark}
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.id}>
              {columns.map((column, index) => {
                const cell = row.cells[column.key] ?? { text: "" };
                const content = (
                  <>
                    {cell.href ? (
                      <Link href={cell.href} className="link">
                        {cell.text}
                      </Link>
                    ) : (
                      cell.text
                    )}
                    {cell.detail ? <span className="block text-[0.8125rem] text-faint">{cell.detail}</span> : null}
                    {cell.share !== undefined ? (
                      <span className="admin-share" aria-hidden="true">
                        <i style={{ transform: `scaleX(${Math.min(Math.max(cell.share, 0), 1)})` }} />
                      </span>
                    ) : null}
                  </>
                );
                return index === 0 ? (
                  <th key={column.key} scope="row">
                    {content}
                  </th>
                ) : (
                  <td
                    key={column.key}
                    data-numeric={column.numeric ? "true" : undefined}
                    data-muted={cell.muted ? "true" : undefined}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
