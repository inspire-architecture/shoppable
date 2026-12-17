import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BeforeAfter } from "./before-after";

const SLIDER_NAME = "Show more of the furnished room";

function renderSlider(initial?: number) {
  const { container } = render(
    <BeforeAfter
      before="/designs/test-room/before.jpg"
      after="/designs/test-room/after.jpg"
      alt={{ before: "The room before", after: "The room after" }}
      labels={{ before: "Before", after: "After", slider: SLIDER_NAME }}
      initial={initial}
    />,
  );
  // The "after" picture is clipped at the --ba-pos custom property of the root.
  const root = container.firstElementChild as HTMLElement;
  const position = () => root.style.getPropertyValue("--ba-pos");
  return { position };
}

describe("BeforeAfter", () => {
  it("exposes the slider under its accessible name", () => {
    renderSlider();

    const slider = screen.getByRole("slider", { name: SLIDER_NAME });
    expect(slider).toHaveAttribute("type", "range");
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "100");
  });

  it("starts at the given position", () => {
    const { position } = renderSlider(40);

    expect(position()).toBe("40%");
    expect(screen.getByRole("slider")).toHaveValue("40");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "40%");
  });

  it("moves the clip position when the slider changes", () => {
    const { position } = renderSlider();
    const slider = screen.getByRole("slider", { name: SLIDER_NAME });
    expect(position()).toBe("70%");

    fireEvent.change(slider, { target: { value: "25" } });

    expect(position()).toBe("25%");
    expect(slider).toHaveValue("25");
    expect(slider).toHaveAttribute("aria-valuetext", "25%");

    fireEvent.change(slider, { target: { value: "100" } });

    expect(position()).toBe("100%");
  });

  it("describes both pictures", () => {
    renderSlider();

    expect(screen.getByRole("img", { name: "The room before" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "The room after" })).toBeInTheDocument();
  });

  it("loads a private picture from its own address when told not to optimise it", () => {
    render(
      <BeforeAfter
        before="/api/designs/abc/picture?kind=photo"
        after="/api/designs/abc/picture?kind=render"
        alt={{ before: "Before", after: "After" }}
        labels={{ before: "Before", after: "After", slider: "Compare" }}
        unoptimized
      />,
    );

    expect(screen.getByRole("img", { name: "After" })).toHaveAttribute(
      "src",
      "/api/designs/abc/picture?kind=render",
    );
    expect(screen.getByRole("img", { name: "Before" })).toHaveAttribute(
      "src",
      "/api/designs/abc/picture?kind=photo",
    );
  });
});
