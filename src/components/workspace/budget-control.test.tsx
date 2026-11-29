import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { BudgetControl } from "./budget-control";

const labels = getDictionary("en").tools.workspace.brief;

function setup(initial: number | null = 2000, market: "GB" | "DE" = "GB") {
  const onChange = vi.fn();
  function Harness({ market: current }: { market: "GB" | "DE" }) {
    const [value, setValue] = useState<number | null>(initial);
    return (
      <BudgetControl
        market={current}
        value={value}
        onChange={(max) => {
          onChange(max);
          setValue(max);
        }}
        locale="en"
        labels={labels}
      />
    );
  }
  const view = render(<Harness market={market} />);
  return { onChange, setMarket: (next: "GB" | "DE") => view.rerender(<Harness market={next} />) };
}

const figure = () => screen.getByTestId("budget-figure");
const field = (symbol = "£") =>
  screen.getByRole<HTMLInputElement>("textbox", { name: `Budget in ${symbol}` });
const noLimit = () => screen.getByRole("switch", { name: "No limit" });
const slider = () => screen.getByRole<HTMLInputElement>("slider");

describe("BudgetControl", () => {
  it("shows the budget with the currency symbol of the market", () => {
    setup(2000, "GB");

    expect(figure()).toHaveTextContent("£2,000");
    expect(field("£")).toHaveValue("2000");
    expect(screen.getByText("£", { selector: "[data-symbol]" })).toBeInTheDocument();
  });

  it("uses the euro sign for the German market", () => {
    setup(2000, "DE");

    expect(figure()).toHaveTextContent("€2,000");
    expect(field("€")).toHaveValue("2000");
  });

  it("changes the label, not the number, when the market changes", () => {
    const { onChange, setMarket } = setup(2000, "GB");

    setMarket("DE");

    expect(figure()).toHaveTextContent("€2,000");
    expect(field("€")).toHaveValue("2000");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes a whole number typed into the field", () => {
    const { onChange } = setup(2000);

    fireEvent.change(field(), { target: { value: "1500" } });

    expect(onChange).toHaveBeenLastCalledWith(1500);
    expect(figure()).toHaveTextContent("£1,500");
  });

  it("accepts only whole numbers of 0 or more", () => {
    const { onChange } = setup(2000);

    fireEvent.change(field(), { target: { value: "-12.5e3 pounds" } });
    expect(onChange).toHaveBeenLastCalledWith(1253);
    expect(field()).toHaveValue("1253");

    fireEvent.change(field(), { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith(0);

    for (const call of onChange.mock.calls) {
      expect(Number.isInteger(call[0]) && call[0] >= 0).toBe(true);
    }
  });

  it("lets the field be cleared while typing and treats it as 0", () => {
    const { onChange } = setup(2000);

    fireEvent.change(field(), { target: { value: "" } });

    expect(field()).toHaveValue("");
    expect(onChange).toHaveBeenLastCalledWith(0);

    fireEvent.blur(field());
    expect(field()).toHaveValue("0");
  });

  it("does not go above the largest budget the server accepts", () => {
    const { onChange } = setup(2000);

    fireEvent.change(field(), { target: { value: "99999999999" } });

    expect(onChange).toHaveBeenLastCalledWith(10_000_000);
  });

  it("has a No limit switch that sets the budget to null and back", () => {
    const { onChange } = setup(2000);
    expect(noLimit()).toHaveAttribute("aria-checked", "false");

    fireEvent.click(noLimit());

    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(noLimit()).toHaveAttribute("aria-checked", "true");
    expect(figure()).toHaveTextContent("No limit");

    fireEvent.click(noLimit());

    expect(onChange).toHaveBeenLastCalledWith(2000);
    expect(noLimit()).toHaveAttribute("aria-checked", "false");
  });

  it("starts with No limit on when there is no budget", () => {
    setup(null);

    expect(noLimit()).toHaveAttribute("aria-checked", "true");
    expect(figure()).toHaveTextContent("No limit");
    expect(field()).toHaveValue("");
  });

  it("sets a budget, and so ends No limit, when a number is typed", () => {
    const { onChange } = setup(null);

    fireEvent.change(field(), { target: { value: "800" } });

    expect(onChange).toHaveBeenLastCalledWith(800);
    expect(noLimit()).toHaveAttribute("aria-checked", "false");
  });

  it("has a slider that sets the budget in steps", () => {
    const { onChange } = setup(2000);
    expect(slider()).toHaveValue("2000");
    expect(slider()).toHaveAccessibleName("Budget, up to £10,000");

    fireEvent.change(slider(), { target: { value: "3500" } });

    expect(onChange).toHaveBeenLastCalledWith(3500);
    expect(field()).toHaveValue("3500");
    expect(slider()).toHaveAttribute("aria-valuetext", "£3,500");
  });

  it("keeps a typed budget above the slider's range and shows the slider at its end", () => {
    setup(25000);

    expect(field()).toHaveValue("25000");
    expect(figure()).toHaveTextContent("£25,000");
    expect(slider()).toHaveValue("10000");
  });
});
