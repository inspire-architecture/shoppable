import { describe, expect, it } from "vitest";
import { orderReadyEmail, refundEmail } from "./messages";

const order = { packageName: "Smart Shopping", amountMinor: 990, currency: "EUR" as const, projectUrl: "https://roomlinq.com/en/account/projects/p1" };

describe("orderReadyEmail", () => {
  it("names the package, the amount, the link and the withdrawal note in English", () => {
    const email = orderReadyEmail("en", order);
    expect(email.subject).toBe("Your Smart Shopping is ready");
    for (const part of [email.html, email.text]) {
      expect(part).toContain("€9.90");
      expect(part).toContain(order.projectUrl);
      expect(part).toContain("You agreed that your package starts at once, so the 14-day right to cancel no longer applies.");
    }
  });

  it("is written in German for the German site", () => {
    const email = orderReadyEmail("de", { ...order, projectUrl: "https://roomlinq.com/de/account/projects/p1" });
    expect(email.subject).toBe("Ihr Smart Shopping ist bereit");
    expect(email.text).toContain("9,90\u00a0€");
    expect(email.text).toContain("Widerrufsrecht");
  });

  it("escapes the package name and the link in the HTML", () => {
    const email = orderReadyEmail("en", { ...order, packageName: "<b>Smart</b> & co", projectUrl: 'https://x.test/"a' });
    expect(email.html).toContain("&lt;b&gt;Smart&lt;/b&gt; &amp; co");
    expect(email.html).not.toContain("<b>Smart</b>");
    expect(email.html).toContain("https://x.test/&quot;a");
  });

  it("carries no images or tracking", () => {
    const email = orderReadyEmail("en", order);
    expect(email.html).not.toMatch(/<img|<script|pixel/i);
  });
});

describe("refundEmail", () => {
  it("states the amount and that the rights end on a full refund", () => {
    const email = refundEmail("en", { amountMinor: 2490, currency: "EUR", fullRefund: true });
    expect(email.subject).toBe("Your refund of €24.90 is on its way");
    expect(email.text).toMatch(/no longer/i);
  });

  it("states that the unused rights end on a partial refund", () => {
    const email = refundEmail("en", { amountMinor: 490, currency: "GBP", fullRefund: false });
    expect(email.subject).toBe("Your refund of £4.90 is on its way");
    expect(email.text).toMatch(/unused/i);
  });

  it("is written in German for the German site", () => {
    const email = refundEmail("de", { amountMinor: 2490, currency: "EUR", fullRefund: true });
    expect(email.subject).toBe("Ihre Erstattung von 24,90\u00a0€ ist unterwegs");
  });
});
