import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { designPieceCount, getAllDesigns, localizeDesign } from "@/content/designs";
import { StyleIndex } from "./style-index";

const designs = getAllDesigns();

describe("StyleIndex", () => {
  it("lists every example as a numbered row linking to its design page", () => {
    render(<StyleIndex designs={designs} locale="en" piecesLabel="{count} pieces" />);

    const rows = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rows).toHaveLength(designs.length);
    designs.forEach((design, index) => {
      const row = rows[index];
      expect(row).toHaveTextContent(`${String(index + 1).padStart(2, "0")}/`);
      expect(within(row).getByRole("link")).toHaveAttribute("href", `/en/explore/${design.slug}`);
      expect(row).toHaveTextContent(design.style);
      expect(row).toHaveTextContent(`${designPieceCount(design)} pieces`);
      // The picture repeats the row: decorative, with empty alt text.
      expect(row.querySelector("img")).toHaveAttribute("alt", "");
    });
  });

  it("uses the German style names on a German page", () => {
    const german = designs.map((design) => localizeDesign(design, "de"));
    render(<StyleIndex designs={german} locale="de" piecesLabel="{count} Teile" />);

    expect(screen.getByText(german[0].style)).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getAllByRole("link")[0]).toHaveAttribute(
      "href",
      `/de/explore/${german[0].slug}`,
    );
  });
});
