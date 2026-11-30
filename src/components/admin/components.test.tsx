import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { parseRange } from "@/admin/range";
import { formatCount, formatUsd } from "@/admin/money";
import { getDictionary } from "@/i18n/get-dictionary";
import { AdminShell } from "./admin-shell";
import { BarChart, niceMax } from "./bar-chart";
import { DataTable } from "./data-table";
import { describeChange, formatDay, formatMoment, formatPercent } from "./format";
import { StatTile } from "./stat-tile";

const t = getDictionary("en").admin;
const NOW = new Date("2026-11-30T12:00:00.000Z");

describe("StatTile", () => {
  it("shows the figure of the period, the change in words and the figure of the period before", () => {
    render(<StatTile label="Visitors" value="1,250" change="Up 25%" before="1,000 in the period before" />);

    const tile = screen.getByText("Visitors").closest("[data-tile]") as HTMLElement;
    expect(within(tile).getByText("1,250")).toBeInTheDocument();
    expect(within(tile).getByText("Up 25%")).toBeInTheDocument();
    expect(within(tile).getByText("1,000 in the period before")).toBeInTheDocument();
  });

  it("shows amounts of several currencies one under the other, never as one figure", () => {
    const { container } = render(<StatTile label="Revenue" lines={["€85.00", "£120.00"]} />);

    const value = container.querySelector("[data-value]") as HTMLElement;
    expect([...value.children].map((line) => line.textContent)).toEqual(["€85.00", "£120.00"]);
    expect(container.textContent).not.toContain("205");
  });
});

describe("describeChange", () => {
  it("says a change in words", () => {
    expect(describeChange(0.25, t.compare)).toBe("Up 25%");
    expect(describeChange(-0.081, t.compare)).toBe("Down 8.1%");
    expect(describeChange(0, t.compare)).toBe("No change");
    expect(describeChange(null, t.compare)).toBe("Nothing in the period before");
    expect(formatPercent(1.5)).toBe("150%");
  });
});

describe("dates", () => {
  it("writes days and moments in UTC", () => {
    expect(formatDay("2026-11-04")).toBe("4 Nov 2026");
    expect(formatMoment("2026-11-04T23:59:00.000Z", "Not known")).toBe("4 Nov 2026, 23:59");
    expect(formatMoment(null, "Not known")).toBe("Not known");
  });
});

describe("BarChart", () => {
  const days = [
    { day: "2026-11-10", primary: 60, secondary: 120 },
    { day: "2026-11-11", primary: 0, secondary: 0 },
    { day: "2026-11-12", primary: 45, secondary: 80 },
  ];

  function chart(patch: Partial<Parameters<typeof BarChart>[0]> = {}) {
    return render(
      <BarChart
        title="Visitors and page views by day"
        days={days}
        primaryName="Visitors"
        secondaryName="Page views"
        format={formatCount}
        labels={t.chart}
        {...patch}
      />,
    );
  }

  it("is plain SVG with one bar per day and series, and a description of what it shows", () => {
    const { container } = chart();

    const svg = screen.getByRole("img");
    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg).toHaveAccessibleName(
      "Visitors and page views by day, 10 Nov 2026 to 12 Nov 2026. The highest is 60 visitors, on 10 Nov 2026.",
    );
    expect(container.querySelectorAll("rect.admin-chart-primary")).toHaveLength(3);
    expect(container.querySelectorAll("rect.admin-chart-secondary")).toHaveLength(3);
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("uses the accent for the primary series only", () => {
    const { container } = chart();

    expect(container.querySelectorAll(".admin-chart-primary").length).toBeGreaterThan(0);
    // Colour comes from two classes and nothing inline.
    for (const rect of container.querySelectorAll("rect")) {
      expect(rect.getAttribute("fill")).toBeNull();
      expect(rect.getAttribute("style")).toBeNull();
    }
  });

  it("has a real table beneath with every day and both figures", () => {
    chart();

    const table = screen.getByRole("table", { name: "Visitors and page views by day" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(within(rows[0]).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Day",
      "Visitors",
      "Page views",
    ]);
    expect(within(rows[1]).getByRole("rowheader")).toHaveTextContent("10 Nov 2026");
    expect(within(rows[1]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["60", "120"]);
    expect(within(rows[2]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["0", "0"]);
    expect(screen.getByText(t.chart.table).tagName.toLowerCase()).toBe("summary");
  });

  it("draws one series when there is one, with the values as they are formatted", () => {
    const { container } = chart({
      days: [
        { day: "2026-11-10", primary: 0.4 },
        { day: "2026-11-11", primary: 0.13 },
      ],
      primaryName: "Cost",
      secondaryName: undefined,
      format: formatUsd,
    });

    expect(container.querySelectorAll("rect.admin-chart-secondary")).toHaveLength(0);
    expect(within(screen.getByRole("table")).getByText("US$0.40")).toBeInTheDocument();
  });

  it("says that there is nothing to draw instead of drawing an empty chart", () => {
    const { container } = chart({ days: [{ day: "2026-11-10", primary: 0, secondary: 0 }] });

    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText(t.chart.none)).toBeInTheDocument();
  });

  it("scales to a round figure at or above the largest value", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(120)).toBe(200);
    expect(niceMax(200)).toBe(200);
    expect(niceMax(0.43)).toBe(0.5);
    expect(niceMax(3400)).toBe(5000);
  });
});

describe("DataTable", () => {
  const columns = [
    { key: "page", label: "Page" },
    { key: "views", label: "Page views", numeric: true },
  ];
  const rows = [
    { id: "a", cells: { page: { text: "/en/tools" }, views: { text: "30", sort: 30 } } },
    { id: "b", cells: { page: { text: "/en" }, views: { text: "1,200", sort: 1200 } } },
    { id: "c", cells: { page: { text: "/en/explore" }, views: { text: "70", sort: 70 } } },
  ];

  function table(patch: Partial<Parameters<typeof DataTable>[0]> = {}) {
    return render(
      <DataTable caption="Pages" columns={columns} rows={rows} empty="Nothing yet." labels={t.table} {...patch} />,
    );
  }

  const firstColumn = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getByRole("rowheader").textContent);

  it("is a table with a caption, column headers and a header for every row", () => {
    table();

    expect(screen.getByRole("table", { name: "Pages" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(firstColumn()).toEqual(["/en/tools", "/en", "/en/explore"]);
  });

  it("sorts by a column when its header is pressed: figures largest first, by value and not by text", () => {
    table();

    fireEvent.click(screen.getByRole("button", { name: "Page views" }));

    expect(firstColumn()).toEqual(["/en", "/en/explore", "/en/tools"]);
    expect(screen.getByRole("columnheader", { name: /Page views/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("turns the order round on a second press, and sorts names from A", () => {
    table();

    fireEvent.click(screen.getByRole("button", { name: "Page views" }));
    fireEvent.click(screen.getByRole("button", { name: "Page views" }));
    expect(firstColumn()).toEqual(["/en/tools", "/en/explore", "/en"]);
    expect(screen.getByRole("columnheader", { name: /Page views/ })).toHaveAttribute("aria-sort", "ascending");

    fireEvent.click(screen.getByRole("button", { name: "Page" }));
    expect(firstColumn()).toEqual(["/en", "/en/explore", "/en/tools"]);
    expect(screen.getByRole("columnheader", { name: /Page views/ })).not.toHaveAttribute("aria-sort");
  });

  it("starts in the order it is told to", () => {
    table({ initialSort: { key: "views", dir: "desc" } });
    expect(firstColumn()).toEqual(["/en", "/en/explore", "/en/tools"]);
  });

  it("leaves the order to the server when the table is one page of a list: headers are links", () => {
    table({
      serverSort: {
        current: { key: "views", dir: "desc" },
        hrefs: { page: "/en/admin/users?sort=email&dir=asc", views: "/en/admin/users?sort=cost&dir=asc" },
      },
    });

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "Page" })).toHaveAttribute("href", "/en/admin/users?sort=email&dir=asc");
    expect(screen.getByRole("columnheader", { name: /Page views/ })).toHaveAttribute("aria-sort", "descending");
    // The rows stay as the server sent them.
    expect(firstColumn()).toEqual(["/en/tools", "/en", "/en/explore"]);
  });

  it("links a cell and shows a second line under it", () => {
    table({
      rows: [
        {
          id: "u",
          cells: {
            page: { text: "anna@example.com", href: "/en/admin/users/1", detail: "Anna Lind" },
            views: { text: "price not set", muted: true },
          },
        },
      ],
    });

    expect(screen.getByRole("link", { name: "anna@example.com" })).toHaveAttribute("href", "/en/admin/users/1");
    expect(screen.getByText("Anna Lind")).toBeInTheDocument();
    expect(screen.getByText("price not set")).toHaveAttribute("data-muted", "true");
  });

  it("says so instead of showing an empty table", () => {
    table({ rows: [] });

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("Nothing yet.")).toBeInTheDocument();
  });
});

describe("AdminShell", () => {
  const range = parseRange({ range: "7" }, NOW);

  function shell(patch: Partial<Parameters<typeof AdminShell>[0]> = {}) {
    return render(
      <AdminShell locale="en" section="traffic" heading="Who *came by*" lead="Lead." range={range} sample={false} {...patch}>
        <p>Content</p>
      </AdminShell>,
    );
  }

  it("links the six sections, marks the current one and carries the period along", () => {
    shell();

    const nav = screen.getByRole("navigation", { name: t.nav.label });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Overview",
      "Traffic",
      "Usage and cost",
      "Revenue",
      "Orders",
      "Users",
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/en/admin?range=7",
      "/en/admin/traffic?range=7",
      "/en/admin/usage?range=7",
      "/en/admin/revenue?range=7",
      "/en/admin/orders?range=7",
      "/en/admin/users",
    ]);
    expect(within(nav).getByRole("link", { name: "Traffic" })).toHaveAttribute("aria-current", "page");
  });

  it("offers today, 7, 30 and 90 days as links that keep the period in the address", () => {
    shell();

    const period = screen.getByRole("region", { name: t.range.label });
    expect(within(period).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Today", "/en/admin/traffic?range=today"],
      ["7 days", "/en/admin/traffic?range=7"],
      ["30 days", "/en/admin/traffic?range=30"],
      ["90 days", "/en/admin/traffic?range=90"],
    ]);
    expect(within(period).getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "true");
  });

  it("offers a custom period as a form that puts the two days into the address", () => {
    const { container } = shell();

    const form = container.querySelector("form") as HTMLFormElement;
    expect(form.method).toBe("get");
    expect(form.getAttribute("action")).toBe("/en/admin/traffic");
    expect(form.querySelector<HTMLInputElement>('input[name="range"]')?.value).toBe("custom");
    expect(screen.getByLabelText("From")).toHaveValue("2026-11-24");
    expect(screen.getByLabelText("To")).toHaveValue("2026-11-30");
  });

  it("says which days are shown and which they are compared with, in UTC", () => {
    shell();

    expect(screen.getByText("24 Nov 2026 to 30 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText(/Compared with 17 Nov 2026 to 23 Nov 2026\. Days are UTC days\./)).toBeInTheDocument();
  });

  it("carries a custom period along too", () => {
    shell({ range: parseRange({ range: "custom", from: "2026-11-10", to: "2026-11-14" }, NOW) });

    expect(screen.getByRole("link", { name: "Revenue" })).toHaveAttribute(
      "href",
      "/en/admin/revenue?range=custom&from=2026-11-10&to=2026-11-14",
    );
    expect(screen.queryByRole("link", { current: "true" })).toBeNull();
  });

  it("marks made-up figures as sample data, and real ones not", () => {
    const real = shell();
    expect(screen.queryByText(t.sample)).toBeNull();
    real.unmount();

    shell({ sample: true });
    expect(screen.getByText(t.sample)).toBeInTheDocument();
    expect(screen.getByText(t.sampleNote)).toBeInTheDocument();
  });

  it("has one h1 and no period controls on a page that has no period", () => {
    shell({ section: "users", range: undefined });

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("region", { name: t.range.label })).toBeNull();
  });
});
