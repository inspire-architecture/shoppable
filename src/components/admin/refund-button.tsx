"use client";

import { useState } from "react";
import { adminCopy } from "@/i18n/dictionaries/admin";

/**
 * Asks Stripe to refund an order in full. The first press asks to confirm;
 * the order itself changes when Stripe's event arrives, so this only says
 * that the refund was requested.
 */
export function RefundButton({ orderId }: { orderId: string }) {
  const t = adminCopy.payments;
  const [state, setState] = useState<"idle" | "confirm" | "busy" | "requested" | "failed">("idle");

  const refund = async () => {
    setState("busy");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: "{}",
      });
      setState(response.status === 202 ? "requested" : "failed");
    } catch {
      setState("failed");
    }
  };

  if (state === "requested") {
    return <p role="status" className="text-sm">{t.refundRequested}</p>;
  }
  return (
    <div className="grid gap-2">
      {state === "confirm" || state === "busy" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{t.refundConfirm}</span>
          <button type="button" className="pill pill-sm" disabled={state === "busy"} onClick={() => void refund()}>
            {t.refund}
          </button>
        </div>
      ) : (
        <button type="button" className="pill pill-ghost pill-sm" onClick={() => setState("confirm")}>
          {t.refund}
        </button>
      )}
      {state === "failed" ? (
        <p role="alert" className="field-error">
          {t.refundFailed}
        </p>
      ) : null}
    </div>
  );
}
