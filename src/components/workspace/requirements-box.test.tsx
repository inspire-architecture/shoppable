import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { MAX_REQUIREMENTS_LENGTH, RequirementsBox } from "./requirements-box";

const labels = getDictionary("en").tools.workspace.brief;

function setup(initial = "") {
  const onChange = vi.fn();
  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <RequirementsBox
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        labels={labels}
      />
    );
  }
  render(<Harness />);
  return { onChange };
}

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Requirements" });

describe("RequirementsBox", () => {
  it("allows 1000 characters, the same limit as the server", () => {
    setup();

    expect(MAX_REQUIREMENTS_LENGTH).toBe(1000);
    expect(box()).toHaveAttribute("maxlength", "1000");
  });

  it("shows a counter that follows the text", () => {
    setup();
    expect(screen.getByTestId("requirements-counter")).toHaveTextContent("0 / 1000");

    fireEvent.change(box(), { target: { value: "Keep the oak floor." } });

    expect(screen.getByTestId("requirements-counter")).toHaveTextContent("19 / 1000");
    expect(screen.getByText("19 of 1000 characters used")).toBeInTheDocument();
  });

  it("passes on what is typed", () => {
    const { onChange } = setup();

    fireEvent.change(box(), { target: { value: "Two cats." } });

    expect(onChange).toHaveBeenLastCalledWith("Two cats.");
    expect(box()).toHaveValue("Two cats.");
  });

  it("cuts text that is longer than the limit", () => {
    const { onChange } = setup();

    fireEvent.change(box(), { target: { value: "x".repeat(1200) } });

    expect(onChange).toHaveBeenLastCalledWith("x".repeat(1000));
    expect(box().value).toHaveLength(1000);
    expect(screen.getByTestId("requirements-counter")).toHaveTextContent("1000 / 1000");
    expect(screen.getByTestId("requirements-counter")).toHaveAttribute("data-full", "true");
  });

  it("ties the hint and the counter to the box", () => {
    setup();

    expect(box()).toHaveAccessibleDescription(/Must-haves, things to keep, household needs\./);
  });
});
