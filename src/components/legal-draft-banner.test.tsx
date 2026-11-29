import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalDraftBanner } from "./legal-draft-banner";

describe("LegalDraftBanner", () => {
  it("is shown while the legal copy has not been reviewed", () => {
    render(<LegalDraftBanner locale="en" reviewed={false} />);

    expect(screen.getByText("Draft, pending legal review")).toBeInTheDocument();
  });

  it("is not rendered once the legal copy has been reviewed", () => {
    const { container } = render(<LegalDraftBanner locale="en" reviewed />);

    expect(container).toBeEmptyDOMElement();
  });
});
