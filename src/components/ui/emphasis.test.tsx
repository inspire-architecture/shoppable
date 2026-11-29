import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Emphasis, EmphasisText, plainText } from "./emphasis";

describe("Emphasis", () => {
  it("renders its children in an element with the serif-italic class", () => {
    render(<Emphasis>pieces you can buy</Emphasis>);

    const phrase = screen.getByText("pieces you can buy");
    expect(phrase.tagName).toBe("EM");
    expect(phrase).toHaveClass("t-em");
  });
});

describe("EmphasisText", () => {
  it("emphasises the phrase between asterisks and leaves the rest plain", () => {
    render(
      <h2>
        <EmphasisText text="How it *works*, step by step" />
      </h2>,
    );

    expect(screen.getByRole("heading")).toHaveTextContent("How it works, step by step");
    expect(screen.getByText("works")).toHaveClass("t-em");
    expect(screen.getByRole("heading").querySelectorAll("em")).toHaveLength(1);
  });

  it("emphasises at most one phrase per heading", () => {
    render(
      <h2>
        <EmphasisText text="*One* and *two*" />
      </h2>,
    );

    const heading = screen.getByRole("heading");
    expect(heading).toHaveTextContent("One and two");
    expect(heading.querySelectorAll("em")).toHaveLength(1);
    expect(screen.getByText("One")).toHaveClass("t-em");
  });

  it("renders a string without a marked phrase as it is", () => {
    render(
      <h2>
        <EmphasisText text="Questions" />
      </h2>,
    );

    expect(screen.getByRole("heading").querySelector("em")).toBeNull();
    expect(screen.getByRole("heading")).toHaveTextContent("Questions");
  });

  it("gives the plain text of a marked string", () => {
    expect(plainText("How it *works*")).toBe("How it works");
  });
});
