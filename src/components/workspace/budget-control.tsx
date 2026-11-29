"use client";

import { type CSSProperties, useId, useState } from "react";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import type { ToolSettings } from "@/tools/types";
import { fill, type WorkspaceLabels } from "./types";

type Market = ToolSettings["market"];

const currencies = { GB: "GBP", DE: "EUR" } as const satisfies Record<Market, "GBP" | "EUR">;
const symbols = { GB: "£", DE: "€" } as const satisfies Record<Market, string>;

/** The largest budget the agent endpoint accepts. */
export const MAX_BUDGET = 10_000_000;
/** The range of the slider. A larger budget can be typed. */
const SLIDER_MAX = 10_000;
const SLIDER_STEP = 50;
/** The budget the slider and the field start from when "No limit" is switched off. */
const STARTING_BUDGET = 2000;

export function currencyOf(market: Market): "GBP" | "EUR" {
  return currencies[market];
}

/**
 * The budget: the most the catalogue pieces of one picture may cost together,
 * in the market's currency. A slider for a quick setting, a field for an
 * exact one and a "No limit" switch. The number belongs to the user: changing
 * the market changes the currency it is read in, not the number.
 */
export function BudgetControl({
  market,
  value,
  onChange,
  locale,
  labels,
}: {
  market: Market;
  /** A whole number of 0 or more, or null for no limit. */
  value: number | null;
  onChange: (max: number | null) => void;
  locale: Locale;
  labels: WorkspaceLabels["brief"];
}) {
  const id = useId();
  // What is being typed, while it is not yet a number ("" after clearing).
  const [draft, setDraft] = useState<string | null>(null);
  // The last number set, to come back to when "No limit" is switched off.
  const [remembered, setRemembered] = useState(value ?? STARTING_BUDGET);

  const currency = currencies[market];
  const symbol = symbols[market];
  const unlimited = value === null;
  const price = (amount: number) => formatPrice(amount, currency, locale);
  const sliderValue = Math.min(SLIDER_MAX, value ?? remembered);

  const set = (next: number) => {
    const bounded = Math.min(MAX_BUDGET, Math.max(0, Math.round(next)));
    setRemembered(bounded);
    onChange(bounded);
  };

  return (
    <div className="ws-budget" data-unlimited={unlimited}>
      <div className="ws-field-head">
        <span id={`${id}-label`} className="ws-field-label">
          {labels.budget}
        </span>
        <output
          data-testid="budget-figure"
          className="ws-budget-figure t-figure"
          htmlFor={`${id}-slider ${id}-amount`}
        >
          {unlimited ? labels.noLimit : price(value)}
        </output>
      </div>

      <input
        id={`${id}-slider`}
        type="range"
        className="ws-range"
        min={0}
        max={SLIDER_MAX}
        step={SLIDER_STEP}
        value={sliderValue}
        aria-label={fill(labels.budgetSlider, { max: price(SLIDER_MAX) })}
        aria-valuetext={unlimited ? labels.noLimit : price(value)}
        style={{ "--fill": `${(sliderValue / SLIDER_MAX) * 100}%` } as CSSProperties}
        onChange={(event) => {
          setDraft(null);
          set(Number(event.target.value));
        }}
      />

      <div className="ws-budget-row">
        <label className="ws-amount">
          <span className="sr-only">{fill(labels.budgetAmount, { currency: symbol })}</span>
          <span aria-hidden="true" data-symbol className="ws-amount-symbol">
            {symbol}
          </span>
          <input
            id={`${id}-amount`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            className="ws-amount-input t-figure"
            placeholder={unlimited ? "—" : undefined}
            value={draft ?? (unlimited ? "" : String(value))}
            onChange={(event) => {
              // Whole numbers of 0 or more: every other character is dropped.
              const digits = event.target.value.replace(/\D/g, "").slice(0, 9);
              setDraft(digits);
              set(digits === "" ? 0 : Number(digits));
            }}
            onBlur={() => setDraft(null)}
          />
        </label>

        <button
          type="button"
          role="switch"
          aria-checked={unlimited}
          className="ws-switch"
          onClick={() => {
            setDraft(null);
            onChange(unlimited ? remembered : null);
          }}
        >
          <span aria-hidden="true" className="ws-switch-track">
            <span className="ws-switch-thumb" />
          </span>
          {labels.noLimit}
        </button>
      </div>

      <p className="ws-field-hint">{labels.budgetHint}</p>
    </div>
  );
}
