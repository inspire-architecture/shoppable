// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { toBillingEvent } from "./gateway";

afterEach(() => vi.restoreAllMocks());

function event(type: string, object: unknown) {
  return { id: "evt_1", type, data: { object } };
}

describe("toBillingEvent", () => {
  it("restores the project when a dispute inquiry closes without a chargeback, as when it is won", () => {
    expect(toBillingEvent(event("charge.dispute.closed", { payment_intent: "pi_1", status: "warning_closed" }))).toMatchObject({
      type: "dispute.closed",
      won: true,
    });
    expect(toBillingEvent(event("charge.dispute.closed", { payment_intent: "pi_1", status: "won" }))).toMatchObject({ won: true });
    expect(toBillingEvent(event("charge.dispute.closed", { payment_intent: "pi_1", status: "lost" }))).toMatchObject({ won: false });
  });

  it("logs a handled event whose object has an unexpected shape, with its type and id only", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = toBillingEvent(event("checkout.session.completed", { id: 42, customer_email: "a@b.example" }));
    expect(result).toMatchObject({ type: "ignored" });
    expect(logged).toHaveBeenCalledTimes(1);
    const line = String(logged.mock.calls[0][0]);
    expect(line).toContain("checkout.session.completed");
    expect(line).toContain("evt_1");
    expect(line).not.toContain("a@b.example");
  });

  it("ignores an event type it does not handle without logging", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(toBillingEvent(event("customer.created", {}))).toMatchObject({ type: "ignored" });
    expect(logged).not.toHaveBeenCalled();
  });
});
