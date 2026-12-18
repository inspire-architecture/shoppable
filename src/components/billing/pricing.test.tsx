import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { Pricing, type PricingOffer } from "./pricing";

const t = getBillingCopy("en").pricing;

const offers: PricingOffer[] = [
  { code: "basic", price: "€4.90" },
  { code: "smart", price: "€9.90" },
];

function show(props: Partial<Parameters<typeof Pricing>[0]> = {}) {
  return render(
    <Pricing
      locale="en"
      market="DE"
      offers={offers}
      designId={null}
      signInHref="/en/sign-in?returnTo=%2Fen%2Fpricing"
      {...props}
    />,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("Pricing", () => {
  it("shows each offer with its price, what it gives and the retailer line", () => {
    show();
    expect(screen.getByRole("radio", { name: /Basic/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Smart Shopping/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Complete Home/ })).toBeNull();
    expect(screen.getByText("€9.90")).toBeInTheDocument();
    expect(screen.getByText("Budget breakdown")).toBeInTheDocument();
    expect(screen.getAllByText(t.inclTax).length).toBe(2);
    expect(screen.getByText(t.retailers)).toBeInTheDocument();
  });

  it("enables the submit only once the consent box is checked", () => {
    show();
    const submit = screen.getByRole("button", { name: t.submit });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: t.consent }));
    expect(submit).toBeEnabled();
  });

  it("says when nothing is on sale, without a form", () => {
    show({ offers: [] });
    expect(screen.getByText(t.noOffers)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.submit })).toBeNull();
  });

  it("sends the package, market, design and consent, and nothing about money", async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: "not-on-sale" }, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    show({ designId: "99999999-9999-4999-8999-999999999999" });
    fireEvent.click(screen.getByRole("radio", { name: /Smart Shopping/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: t.consent }));
    fireEvent.click(screen.getByRole("button", { name: t.submit }));

    await waitFor(() => expect(screen.getByText(t.errors.notOnSale)).toBeInTheDocument());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/checkout");
    expect(JSON.parse(String(init.body))).toEqual({
      package: "smart",
      market: "DE",
      designId: "99999999-9999-4999-8999-999999999999",
      consent: true,
      locale: "en",
    });
  });

  it("asks a signed-out visitor to sign in", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "sign-in" }, { status: 401 })));
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: t.consent }));
    fireEvent.click(screen.getByRole("button", { name: t.submit }));
    await waitFor(() => expect(screen.getByRole("link", { name: t.errors.signInLink })).toHaveAttribute(
      "href",
      "/en/sign-in?returnTo=%2Fen%2Fpricing",
    ));
  });

  it("links the market picker to the same page for the other market", () => {
    show({ designId: "99999999-9999-4999-8999-999999999999" });
    expect(screen.getByRole("link", { name: t.markets.GB })).toHaveAttribute(
      "href",
      "/en/pricing?market=GB&design=99999999-9999-4999-8999-999999999999",
    );
    expect(screen.getByRole("link", { name: t.markets.DE })).toHaveAttribute("aria-current", "page");
  });
});
