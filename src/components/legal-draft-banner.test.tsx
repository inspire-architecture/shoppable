import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalDraftBanner } from "./legal-draft-banner";

describe("LegalDraftBanner", () => {
  it("is shown while the legal copy is a draft", () => {
    render(<LegalDraftBanner locale="en" status="draft" />);

    expect(screen.getByText("Draft, pending legal review")).toBeInTheDocument();
  });

  it.each(["owner-approved", "lawyer-reviewed"] as const)(
    "is not rendered once the legal copy is %s",
    (status) => {
      const { container } = render(<LegalDraftBanner locale="en" status={status} />);

      expect(container).toBeEmptyDOMElement();
    },
  );

  it("follows the site's own legal status when none is given", () => {
    const { container } = render(<LegalDraftBanner locale="en" />);

    expect(container).toBeEmptyDOMElement();
  });
});
