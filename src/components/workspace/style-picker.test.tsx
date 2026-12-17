import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { styles } from "@/tools/styles";
import { StylePicker } from "./style-picker";

const labels = getDictionary("en").tools.workspace.brief;

function setup(value: string | null = null) {
  const onChange = vi.fn();
  render(<StylePicker value={value} locale="en" onChange={onChange} labels={labels} />);
  return { onChange };
}

describe("StylePicker", () => {
  it("offers No preference and the 12 styles, in order", () => {
    setup();

    const group = screen.getByRole("radiogroup", { name: "Style" });
    expect(group).toBeInTheDocument();
    expect(styles).toHaveLength(12);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(13);
    expect(radios[0]).toHaveAccessibleName("No preference");
    styles.forEach((style, index) => {
      expect(radios[index + 1]).toHaveAccessibleName(style.name);
    });
  });

  it("gives every style its description", () => {
    setup();

    for (const style of styles) {
      expect(screen.getByRole("radio", { name: style.name })).toHaveAccessibleDescription(
        style.description,
      );
      expect(screen.getByText(style.description)).toBeInTheDocument();
    }
  });

  it("has No preference chosen when there is no style", () => {
    setup(null);

    expect(screen.getByRole("radio", { name: "No preference" })).toBeChecked();
    expect(screen.getByTestId("style-chosen")).toHaveTextContent("No preference");
  });

  it("reports the slug of the style that is chosen, and null for No preference", () => {
    const { onChange } = setup("modern");

    fireEvent.click(screen.getByRole("radio", { name: "Japandi" }));
    expect(onChange).toHaveBeenLastCalledWith("japandi");

    fireEvent.click(screen.getByRole("radio", { name: "No preference" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("shows the chosen style's name and its description in full", () => {
    setup("japandi");
    const japandi = styles.find((style) => style.slug === "japandi")!;

    expect(screen.getByRole("radio", { name: "Japandi" })).toBeChecked();
    expect(screen.getByTestId("style-chosen")).toHaveTextContent("Japandi");
    const chosen = screen.getByText(japandi.description);
    expect(chosen).toHaveAttribute("data-full", "true");
    const other = screen.getByText(styles.find((style) => style.slug === "modern")!.description);
    expect(other).toHaveAttribute("data-full", "false");
  });

  it("treats a style it does not know as No preference", () => {
    setup("brutalist");

    expect(screen.getByRole("radio", { name: "No preference" })).toBeChecked();
  });

  it("shows the German names and descriptions on a German page, and still answers with the slug", () => {
    const onChange = vi.fn();
    const german = getDictionary("de").tools.workspace.brief;
    render(<StylePicker value="scandinavian" locale="de" onChange={onChange} labels={german} />);

    expect(screen.getByRole("radiogroup", { name: "Stil" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")[0]).toHaveAccessibleName("Keine Vorliebe");
    expect(screen.getByTestId("style-chosen")).toHaveTextContent("Skandinavisch");
    fireEvent.click(screen.getByRole("radio", { name: "Mediterran" }));
    expect(onChange).toHaveBeenCalledWith("mediterranean");
  });
});
