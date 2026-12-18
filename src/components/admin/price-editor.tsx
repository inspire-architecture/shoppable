"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isValidAmountMinor } from "@/billing/offers";
import type { PackageCode } from "@/billing/packages";
import { parseMajor } from "@/budget/money";
import type { Currency } from "@/designs/types";
import { adminCopy } from "@/i18n/dictionaries/admin";

/** The minor units of a typed price, or null when it is not one: "9.90" and "9,90" are 990. */
function toMinor(text: string, currency: Currency): number | null {
  const normal = text.trim().replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(normal)) return null;
  try {
    const { minor } = parseMajor(normal, currency);
    return isValidAmountMinor(minor) ? minor : null;
  } catch {
    return null;
  }
}

/** One price of one package: the amount in major units and whether it is on sale. */
export function PriceEditor({
  packageCode,
  name,
  currency,
  amountMinor,
  active,
}: {
  packageCode: PackageCode;
  name: string;
  currency: Currency;
  amountMinor: number | null;
  active: boolean;
}) {
  const t = adminCopy.pricing;
  const router = useRouter();
  const [text, setText] = useState(amountMinor === null ? "" : (amountMinor / 100).toFixed(2));
  const [onSale, setOnSale] = useState(active);
  const [state, setState] = useState<"idle" | "busy" | "invalid" | "failed" | "saved">("idle");

  const save = async () => {
    const minor = toMinor(text, currency);
    if (minor === null) {
      setState("invalid");
      return;
    }
    setState("busy");
    try {
      const response = await fetch("/api/admin/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ package: packageCode, currency, amountMinor: minor, active: onSale }),
      });
      if (!response.ok) {
        setState("failed");
        return;
      }
      setState("saved");
      router.refresh();
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="field-input w-28"
          inputMode="decimal"
          aria-label={t.inputLabel(name, currency)}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setState("idle");
          }}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            aria-label={t.activeLabel(name, currency)}
            checked={onSale}
            onChange={(event) => {
              setOnSale(event.target.checked);
              setState("idle");
            }}
          />
          <span aria-hidden="true">{t.onSale}</span>
        </label>
        <button
          type="button"
          className="pill pill-sm"
          aria-label={t.save(name, currency)}
          disabled={state === "busy"}
          onClick={() => void save()}
        >
          {t.saveText}
        </button>
      </div>
      {state === "invalid" || state === "failed" ? (
        <p role="alert" className="field-error">
          {state === "invalid" ? t.invalid : t.failed}
        </p>
      ) : state === "saved" ? (
        <p role="status" className="text-sm text-muted">
          {t.saved}
        </p>
      ) : null}
    </div>
  );
}
